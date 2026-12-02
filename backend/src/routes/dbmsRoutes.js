const express = require('express');
const ctrl = require('../controllers/dbmsController');

const router = express.Router();
router.get('/presets', ctrl.listPresets);
router.get('/presets/:key', ctrl.runPreset);
router.post('/query', ctrl.executeCustomSelect);
router.get('/schema', ctrl.getSchemaSummary);

module.exports = router;
