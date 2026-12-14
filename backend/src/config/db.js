const { Pool } = require('pg');

let pool = null;
let lastConnectionError = null;
let isCustomPool = false;

function normalizeKeys(row) {
  if (!row || typeof row !== 'object') return row;
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    out[key.toLowerCase()] = value;
  }
  return out;
}

function getSslConfig(connectionString) {
  if (process.env.DATABASE_SSL === 'false') return false;
  if (connectionString && (connectionString.includes('localhost') || connectionString.includes('127.0.0.1'))) {
    return process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false;
  }
  return { rejectUnauthorized: false };
}

function setPool(customPool) {
  pool = customPool;
  isCustomPool = Boolean(customPool);
  lastConnectionError = null;
}

async function initPool() {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    lastConnectionError = 'DATABASE_URL is not configured in environment variables';
    throw new Error(lastConnectionError);
  }

  try {
    const newPool = new Pool({
      connectionString,
      ssl: getSslConfig(connectionString),
      max: Number(process.env.PG_POOL_MAX || 10),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
    await newPool.query('SELECT 1');
    pool = newPool;
    isCustomPool = false;
    lastConnectionError = null;
    return pool;
  } catch (err) {
    lastConnectionError = err.message;
    pool = null;
    throw err;
  }
}

async function query(sql, values = []) {
  if (!pool) {
    await initPool();
  }
  const start = Date.now();
  const params = Array.isArray(values) ? values : [];
  const result = await pool.query(sql, params);
  const executionTimeMs = Date.now() - start;

  return {
    rows: (result.rows || []).map(normalizeKeys),
    rowCount: result.rowCount || 0,
    fields: (result.fields || []).map((col) => ({
      name: col.name.toLowerCase(),
      dataTypeID: col.dataTypeID,
    })),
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
    const tx = {
      query: async (sql, values = []) => {
        const params = Array.isArray(values) ? values : [];
        const result = await client.query(sql, params);
        return {
          rows: (result.rows || []).map(normalizeKeys),
          rowCount: result.rowCount || 0,
        };
      },
    };
    const res = await callback(tx);
    await client.query('COMMIT');
    return res;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {
      // Ignore rollback errors
    }
    throw err;
  } finally {
    client.release();
  }
}

async function checkHealth() {
  try {
    const res = await query(
      'SELECT version() AS db_version, current_user AS current_user, current_database() AS database_name'
    );
    return {
      connected: true,
      mode: isCustomPool ? 'In-Memory Test PostgreSQL' : 'PostgreSQL',
      details: res.rows[0] || null,
      error: null,
    };
  } catch (err) {
    return {
      connected: false,
      mode: 'PostgreSQL',
      details: null,
      error: err.message || lastConnectionError,
    };
  }
}

async function closePool() {
  if (pool) {
    if (typeof pool.end === 'function') {
      await pool.end();
    }
    pool = null;
    isCustomPool = false;
  }
}

function mapPgError(err) {
  if (!err) return { status: 500, message: 'Unexpected server error' };

  if (
    err.message?.includes('DATABASE_URL') ||
    err.code === 'ECONNREFUSED' ||
    err.code === 'ENOTFOUND' ||
    err.code === '28P01' ||
    err.code === 'ETIMEDOUT'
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
        message: 'A record with this unique value already exists.',
      };
    case '23502':
      return {
        status: 400,
        message: 'A required field is missing.',
      };
    case '23514':
      return {
        status: 400,
        message: 'Input value violates a database check constraint.',
      };
    case '23503':
      return {
        status: 400,
        message: 'Referenced record does not exist or cannot be removed while referenced.',
      };
    case '42P01':
      return {
        status: 500,
        message: 'Database tables are not initialized. Run migrations first.',
      };
    default:
      return {
        status: err.statusCode || 500,
        message: err.message || 'Database operation failed',
      };
  }
}

module.exports = {
  setPool,
  initPool,
  closePool,
  query,
  withTransaction,
  checkHealth,
  mapPgError,
};
