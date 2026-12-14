const express = require('express');
const ctrl = require('../controllers/dbmsController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/presets', authenticate, authorize('admin'), ctrl.listPresets);
router.get('/presets/:key', authenticate, authorize('admin'), ctrl.runPreset);
router.post('/query', authenticate, authorize('admin'), ctrl.executeCustomSelect);
router.get('/schema', authenticate, authorize('admin'), ctrl.getSchemaSummary);

module.exports = router;
