const express = require('express');
const ctrl = require('../controllers/departmentController');

const router = express.Router();
router.get('/', ctrl.listDepartments);
router.post('/', ctrl.createDepartment);
router.put('/:id', ctrl.updateDepartment);
router.delete('/:id', ctrl.deleteDepartment);

module.exports = router;
