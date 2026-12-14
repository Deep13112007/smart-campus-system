const fs = require('fs');
const path = require('path');
const { query, withTransaction } = require('../src/config/db');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'database', 'migrations');

async function resetSchema() {
  const dropTables = [
    'resource_loans',
    'library_resources',
    'notices',
    'room_bookings',
    'timetable_slots',
    'rooms',
    'smart_attendance',
    'enrollments',
    'courses',
    'users',
    'students',
    'faculty',
    'departments',
    'schema_migrations',
  ];
  for (const table of dropTables) {
    await query(`DROP TABLE IF EXISTS ${table} CASCADE`);
  }
}

async function runMigrations({ reset = false } = {}) {
  if (reset) {
    await resetSchema();
  }

  await query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const appliedRes = await query('SELECT filename FROM schema_migrations');
  const appliedSet = new Set(appliedRes.rows.map((r) => r.filename));

  const newlyApplied = [];
  for (const file of files) {
    if (appliedSet.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    await withTransaction(async (tx) => {
      await tx.query(sql);
      await tx.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
    });
    newlyApplied.push(file);
  }

  return newlyApplied;
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const { initPool, closePool } = require('../src/config/db');
  const reset = process.argv.includes('--reset');

  initPool()
    .then(() => runMigrations({ reset }))
    .then((applied) => {
      console.log(
        applied.length
          ? `Applied migrations: ${applied.join(', ')}`
          : 'All migrations already applied.'
      );
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}

module.exports = { runMigrations, resetSchema };
