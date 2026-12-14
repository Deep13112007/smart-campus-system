const express = require('express');
const ctrl = require('../controllers/attendanceController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, ctrl.listAttendance);
router.get('/report', authenticate, ctrl.getStudentAttendanceReport);
router.post('/scan', authenticate, authorize('admin', 'teacher'), ctrl.scanAttendance);
router.post('/bulk', authenticate, authorize('admin', 'teacher'), ctrl.bulkMarkAttendance);
router.delete('/:id', authenticate, authorize('admin', 'teacher'), ctrl.deleteAttendance);

module.exports = router;
