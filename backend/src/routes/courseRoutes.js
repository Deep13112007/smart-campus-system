const express = require('express');
const ctrl = require('../controllers/courseController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, ctrl.listCourses);
router.post('/', authenticate, authorize('admin'), ctrl.createCourse);
router.put('/:id', authenticate, authorize('admin'), ctrl.updateCourse);
router.patch('/:id/faculty', authenticate, authorize('admin'), ctrl.assignFaculty);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteCourse);

module.exports = router;
