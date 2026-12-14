const express = require('express');
const ctrl = require('../controllers/enrollmentController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, ctrl.listEnrollments);
router.post('/', authenticate, authorize('admin'), ctrl.createEnrollment);
router.patch('/:id/grade', authenticate, authorize('admin', 'teacher'), ctrl.updateGrade);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteEnrollment);

module.exports = router;
