const express = require('express');
const ctrl = require('../controllers/noticeController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, ctrl.listNotices);
router.post('/', authenticate, authorize('admin', 'teacher'), ctrl.createNotice);
router.put('/:id', authenticate, authorize('admin', 'teacher'), ctrl.updateNotice);
router.patch('/:id/pin', authenticate, authorize('admin', 'teacher'), ctrl.togglePinNotice);
router.delete('/:id', authenticate, authorize('admin', 'teacher'), ctrl.deleteNotice);

module.exports = router;
