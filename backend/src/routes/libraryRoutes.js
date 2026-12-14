const express = require('express');
const ctrl = require('../controllers/libraryController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/resources', authenticate, ctrl.listResources);
router.post('/resources', authenticate, authorize('admin'), ctrl.createResource);
router.put('/resources/:id', authenticate, authorize('admin'), ctrl.updateResource);
router.delete('/resources/:id', authenticate, authorize('admin'), ctrl.deleteResource);

router.get('/loans', authenticate, ctrl.listLoans);
router.post('/loans', authenticate, ctrl.issueLoan);
router.patch('/loans/:id/return', authenticate, ctrl.returnLoan);

module.exports = router;
