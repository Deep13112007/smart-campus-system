const express = require('express');
const ctrl = require('../controllers/departmentController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, ctrl.listDepartments);
router.post('/', authenticate, authorize('admin'), ctrl.createDepartment);
router.put('/:id', authenticate, authorize('admin'), ctrl.updateDepartment);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteDepartment);

module.exports = router;
