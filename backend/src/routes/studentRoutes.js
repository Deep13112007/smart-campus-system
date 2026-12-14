const express = require('express');
const ctrl = require('../controllers/studentController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, ctrl.listStudents);
router.get('/:id', authenticate, ctrl.getStudentById);
router.post('/', authenticate, authorize('admin'), ctrl.createStudent);
router.put('/:id', authenticate, authorize('admin'), ctrl.updateStudent);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteStudent);

module.exports = router;
