const express = require('express');
const ctrl = require('../controllers/facultyController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, ctrl.listFaculty);
router.post('/', authenticate, authorize('admin'), ctrl.createFaculty);
router.put('/:id', authenticate, authorize('admin'), ctrl.updateFaculty);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteFaculty);

module.exports = router;
