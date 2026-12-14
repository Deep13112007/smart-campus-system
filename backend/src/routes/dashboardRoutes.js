const express = require('express');
const ctrl = require('../controllers/dashboardController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/overview', authenticate, authorize('admin', 'teacher'), ctrl.getDashboardOverview);
router.get('/student', authenticate, authorize('student', 'admin', 'teacher'), ctrl.getStudentDashboard);

module.exports = router;
