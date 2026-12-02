const oracledb = require('oracledb');

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.fetchAsString = [oracledb.CLOB];

if (process.env.ORACLE_CLIENT_DIR) {
  oracledb.initOracleClient({ libDir: process.env.ORACLE_CLIENT_DIR });
}

let pool = null;
let lastConnectionError = null;

function normalizeKeys(row) {
  if (!row || typeof row !== 'object') return row;
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    out[key.toLowerCase()] = value;
  }
  return out;
}

async function initPool() {
  if (pool) return pool;

  const user = process.env.ORACLE_USER || 'system';
  const password = process.env.ORACLE_PASSWORD;
  const connectString = process.env.ORACLE_CONNECTION_STRING || 'localhost:1521/XEPDB1';

  if (!password) {
    lastConnectionError = 'ORACLE_PASSWORD is not configured in backend/.env';
    throw new Error(lastConnectionError);
  }

  try {
    pool = await oracledb.createPool({
      user,
      password,
      connectString,
      poolMin: Number(process.env.ORACLE_POOL_MIN || 2),
      poolMax: Number(process.env.ORACLE_POOL_MAX || 10),
      poolIncrement: Number(process.env.ORACLE_POOL_INCREMENT || 1),
    });
    lastConnectionError = null;
    return pool;
  } catch (err) {
    lastConnectionError = err.message;
    pool = null;
    throw err;
  }
}

async function getConnection() {
  if (!pool) {
    await initPool();
  }
  return pool.getConnection();
}

async function query(sql, binds = {}, options = {}) {
  const conn = await getConnection();
  try {
    const start = Date.now();
    const result = await conn.execute(sql, binds, {
      autoCommit: options.autoCommit ?? true,
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      ...options,
    });
    const executionTimeMs = Date.now() - start;

    return {
      rows: (result.rows || []).map(normalizeKeys),
      rowsAffected: result.rowsAffected || 0,
      metaData: (result.metaData || []).map((col) => ({
        name: col.name.toLowerCase(),
        dbTypeName: col.dbTypeName,
      })),
      outBinds: result.outBinds ? normalizeKeys(result.outBinds) : null,
      executionTimeMs,
    };
  } finally {
    await conn.close();
  }
}

async function withTransaction(callback) {
  const conn = await getConnection();
  try {
    const helpers = {
      execute: async (sql, binds = {}, options = {}) => {
        const result = await conn.execute(sql, binds, {
          autoCommit: false,
          outFormat: oracledb.OUT_FORMAT_OBJECT,
          ...options,
        });
        return {
          rows: (result.rows || []).map(normalizeKeys),
          rowsAffected: result.rowsAffected || 0,
          outBinds: result.outBinds ? normalizeKeys(result.outBinds) : null,
        };
      },
    };
    const res = await callback(helpers);
    await conn.commit();
    return res;
  } catch (err) {
    try {
      await conn.rollback();
    } catch (_) {
      // Ignore rollback failures
    }
    throw err;
  } finally {
    await conn.close();
  }
}

async function checkHealth() {
  try {
    const res = await query(
      `SELECT banner AS db_version, USER AS current_user, SYS_CONTEXT('USERENV', 'CON_NAME') AS container_name FROM v$version FETCH FIRST 1 ROWS ONLY`
    ).catch(async () => {
      // Fallback if v$version privilege is restricted
      return query(
        `SELECT 'Oracle Database' AS db_version, USER AS current_user, SYS_CONTEXT('USERENV', 'CON_NAME') AS container_name FROM DUAL`
      );
    });
    return {
      connected: true,
      mode: process.env.ORACLE_CLIENT_DIR ? 'Thick' : 'Thin',
      connectString: process.env.ORACLE_CONNECTION_STRING || 'localhost:1521/XEPDB1',
      details: res.rows[0] || null,
      error: null,
    };
  } catch (err) {
    return {
      connected: false,
      mode: process.env.ORACLE_CLIENT_DIR ? 'Thick' : 'Thin',
      connectString: process.env.ORACLE_CONNECTION_STRING || 'localhost:1521/XEPDB1',
      details: null,
      error: err.message || lastConnectionError,
    };
  }
}

async function closePool() {
  if (pool) {
    await pool.close(5);
    pool = null;
  }
}

function mapOracleError(err) {
  if (!err) return { status: 500, message: 'Unexpected server error' };

  // Connection / pool errors
  if (
    err.message?.includes('ORACLE_PASSWORD') ||
    err.code === 'NJS-511' ||
    err.code === 'NJS-500' ||
    err.errorNum === 1017 ||
    err.errorNum === 12541 ||
    err.errorNum === 12514
  ) {
    return {
      status: 503,
      message: `Oracle Database unavailable: ${err.message}`,
    };
  }

  switch (err.errorNum) {
    case 1:
      return {
        status: 409,
        message: 'A record with this unique value (Enrollment No, Email, RFID UID, Department, or Course Code) already exists.',
      };
    case 1400:
      return {
        status: 400,
        message: 'A required field is missing (NOT NULL constraint violated).',
      };
    case 2290:
      return {
        status: 400,
        message: 'Field value failed database CHECK constraint (e.g., semester must be 1–8, attendance status must be Present, Absent, or Late).',
      };
    case 2291:
      return {
        status: 400,
        message: 'Referenced Department, Student, Faculty, or Course does not exist.',
      };
    case 2292:
      return {
        status: 409,
        message: 'Cannot delete this record because dependent records still reference it.',
      };
    case 942:
      return {
        status: 500,
        message: 'Database tables are not initialized yet. Run `npm run init-db` in backend.',
      };
    default:
      return {
        status: err.statusCode || 500,
        message: err.message || 'Database operation failed',
      };
  }
}

module.exports = {
  oracledb,
  initPool,
  closePool,
  query,
  withTransaction,
  checkHealth,
  mapOracleError,
};
