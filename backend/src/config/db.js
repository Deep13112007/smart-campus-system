const { Pool } = require('pg');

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

// Convert Oracle SQL syntax (:param, SYSDATE, FROM DUAL, FETCH FIRST) to PostgreSQL
function translateSqlAndBinds(sql, binds = {}) {
  let pgSql = sql
    .replace(/\bFROM\s+DUAL\b/gi, '')
    .replace(/\bSYSDATE\b/gi, 'CURRENT_DATE')
    .replace(/\bSYSTIMESTAMP\b/gi, 'CURRENT_TIMESTAMP')
    .replace(/FETCH\s+FIRST\s+(\d+)\s+ROWS?\s+ONLY/gi, 'LIMIT $1');

  const values = [];
  if (Array.isArray(binds)) {
    return { text: pgSql, values: binds };
  }

  if (binds && typeof binds === 'object') {
    const paramMap = {};
    pgSql = pgSql.replace(/:([a-zA-Z0-9_]+)/g, (match, name) => {
      if (!(name in paramMap)) {
        const val = binds[name] !== undefined ? binds[name] : binds[name.toUpperCase()];
        values.push(val !== undefined ? val : null);
        paramMap[name] = `$${values.length}`;
      }
      return paramMap[name];
    });
  }

  return { text: pgSql, values };
}

async function initPool() {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    lastConnectionError = 'DATABASE_URL is not configured in backend/.env';
    throw new Error(lastConnectionError);
  }

  try {
    pool = new Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
      max: Number(process.env.ORACLE_POOL_MAX || 10),
    });
    await pool.query('SELECT 1');
    lastConnectionError = null;
    return pool;
  } catch (err) {
    lastConnectionError = err.message;
    pool = null;
    throw err;
  }
}

async function query(sql, binds = {}, options = {}) {
  if (!pool) {
    await initPool();
  }
  const start = Date.now();
  const { text, values } = translateSqlAndBinds(sql, binds);
  const result = await pool.query(text, values);
  const executionTimeMs = Date.now() - start;

  return {
    rows: (result.rows || []).map(normalizeKeys),
    rowsAffected: result.rowCount || 0,
    metaData: (result.fields || []).map((col) => ({
      name: col.name.toLowerCase(),
      dbTypeName: String(col.dataTypeID || ''),
    })),
    outBinds: null,
    executionTimeMs,
  };
}

async function withTransaction(callback) {
  if (!pool) {
    await initPool();
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const helpers = {
      execute: async (sql, binds = {}, options = {}) => {
        const { text, values } = translateSqlAndBinds(sql, binds);
        const result = await client.query(text, values);
        return {
          rows: (result.rows || []).map(normalizeKeys),
          rowsAffected: result.rowCount || 0,
          outBinds: null,
        };
      },
    };
    const res = await callback(helpers);
    await client.query('COMMIT');
    return res;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {
      // Ignore rollback failures
    }
    throw err;
  } finally {
    client.release();
  }
}

async function checkHealth() {
  try {
    const res = await query(
      `SELECT version() AS db_version, current_user AS current_user, current_database() AS container_name`
    );
    return {
      connected: true,
      mode: 'Supabase PostgreSQL',
      connectString: 'Supabase Cloud Pooler',
      details: res.rows[0] || null,
      error: null,
    };
  } catch (err) {
    return {
      connected: false,
      mode: 'Supabase PostgreSQL',
      connectString: 'Supabase Cloud Pooler',
      details: null,
      error: err.message || lastConnectionError,
    };
  }
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

function mapOracleError(err) {
  if (!err) return { status: 500, message: 'Unexpected server error' };

  if (
    err.message?.includes('DATABASE_URL') ||
    err.code === 'ECONNREFUSED' ||
    err.code === 'ENOTFOUND' ||
    err.code === '28P01'
  ) {
    return {
      status: 503,
      message: `Database unavailable: ${err.message}`,
    };
  }

  switch (err.code) {
    case '23505':
      return {
        status: 409,
        message: 'A record with this unique value (Enrollment No, Email, RFID UID, Department, or Course Code) already exists.',
      };
    case '23502':
      return {
        status: 400,
        message: 'A required field is missing (NOT NULL constraint violated).',
      };
    case '23514':
      return {
        status: 400,
        message: 'Field value failed database CHECK constraint (e.g., semester must be 1–8, attendance status must be Present, Absent, or Late).',
      };
    case '23503':
      return {
        status: 400,
        message: 'Referenced Department, Student, Faculty, or Course does not exist.',
      };
    case '42P01':
      return {
        status: 500,
        message: 'Database tables are not initialized yet.',
      };
    default:
      return {
        status: err.statusCode || 500,
        message: err.message || 'Database operation failed',
      };
  }
}

module.exports = {
  initPool,
  closePool,
  query,
  withTransaction,
  checkHealth,
  mapOracleError,
};
