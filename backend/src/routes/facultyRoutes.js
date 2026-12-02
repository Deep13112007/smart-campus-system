const express = require('express');
const ctrl = require('../controllers/facultyController');

const router = express.Router();
router.get('/', ctrl.listFaculty);
router.post('/', ctrl.createFaculty);
router.put('/:id', ctrl.updateFaculty);
router.delete('/:id', ctrl.deleteFaculty);

module.exports = router;
