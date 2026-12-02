const express = require('express');
const { checkHealth } = require('../config/db');

const router = express.Router();

router.get('/', async (req, res) => {
  const db = await checkHealth();
  res.status(db.connected ? 200 : 503).json({
    status: db.connected ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    database: db,
  });
});

module.exports = router;
