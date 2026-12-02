require('dotenv').config();
const app = require('./app');
const { initPool, closePool } = require('./config/db');

const PORT = Number(process.env.PORT || 5000);

async function start() {
  try {
    await initPool();
    console.log('Oracle Database connection pool initialized.');
  } catch (err) {
    console.warn('Warning: Oracle Database pool did not connect on startup:', err.message);
    console.warn('Server will still start; configure backend/.env and ensure Oracle DB is running.');
  }

  const server = app.listen(PORT, () => {
    console.log(`Smart Campus API listening on http://localhost:${PORT}`);
  });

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
