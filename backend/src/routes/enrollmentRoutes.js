const express = require('express');
const ctrl = require('../controllers/enrollmentController');

const router = express.Router();
router.get('/', ctrl.listEnrollments);
router.post('/', ctrl.createEnrollment);
router.patch('/:id/grade', ctrl.updateGrade);
router.delete('/:id', ctrl.deleteEnrollment);

module.exports = router;
