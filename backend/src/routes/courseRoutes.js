const express = require('express');
const ctrl = require('../controllers/courseController');

const router = express.Router();
router.get('/', ctrl.listCourses);
router.post('/', ctrl.createCourse);
router.put('/:id', ctrl.updateCourse);
router.patch('/:id/faculty', ctrl.assignFaculty);
router.delete('/:id', ctrl.deleteCourse);

module.exports = router;
