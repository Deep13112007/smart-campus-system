const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { initPool, closePool } = require('../src/config/db');
const { runMigrations } = require('./migrate');
const { seedDatabase } = require('./seed');

async function run() {
  const reset = process.argv.includes('--reset');
  const schemaOnly = process.argv.includes('--schema-only');

  try {
    await initPool();
    const applied = await runMigrations({ reset });
    console.log(
      applied.length
        ? `Applied migrations: ${applied.join(', ')}`
        : 'Schema migrations up to date.'
    );

    if (!schemaOnly) {
      const seedRes = await seedDatabase({ force: reset });
      console.log(
        seedRes.skipped
          ? `Seed skipped: ${seedRes.reason}`
          : 'Database seeded with realistic demo data.'
      );
    }
    console.log('Database initialization complete!');
  } catch (err) {
    console.error('Database initialization failed:', err.message);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

run();
