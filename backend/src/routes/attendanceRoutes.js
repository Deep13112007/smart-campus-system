const express = require('express');
const ctrl = require('../controllers/attendanceController');

const router = express.Router();
router.get('/', ctrl.listAttendance);
router.get('/report', ctrl.getStudentAttendanceReport);
router.post('/scan', ctrl.scanAttendance);
router.post('/bulk', ctrl.bulkMarkAttendance);
router.delete('/:id', ctrl.deleteAttendance);

module.exports = router;
