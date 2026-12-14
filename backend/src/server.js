require('dotenv').config();
const app = require('./app');
const { initPool, closePool } = require('./config/db');
const { runMigrations } = require('../scripts/migrate');
const { seedDatabase } = require('../scripts/seed');

const PORT = Number(process.env.PORT || 5000);

async function bootstrapDatabase() {
  try {
    await initPool();
    console.log('PostgreSQL connection pool initialized.');

    if (process.env.AUTO_MIGRATE !== 'false') {
      const applied = await runMigrations();
      if (applied.length > 0) {
        console.log('Applied migrations on startup:', applied.join(', '));
      }
      if (process.env.AUTO_SEED !== 'false') {
        const seedRes = await seedDatabase();
        if (!seedRes.skipped) {
          console.log('Initial demo data seeded on startup.');
        }
      }
    }
  } catch (err) {
    console.warn('Warning: Database pool did not connect on startup:', err.message);
    console.warn('Server will stay up and retry DB connection on incoming requests.');
  }
}

async function start() {
  const server = app.listen(PORT, () => {
    console.log(`Smart Campus API listening on port ${PORT}`);
  });

  // Bootstrap DB asynchronously so Render healthchecks & port binding succeed immediately without cold-start timeouts
  bootstrapDatabase();

  const shutdown = async () => {
    console.log('\nShutting down Smart Campus API...');
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
