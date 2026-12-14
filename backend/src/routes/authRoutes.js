const express = require('express');
const ctrl = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/login', ctrl.login);
router.post('/register', ctrl.registerStudent);
router.get('/me', authenticate, ctrl.getMe);
router.post('/change-password', authenticate, ctrl.changePassword);
router.get('/users', authenticate, authorize('admin', 'teacher'), ctrl.listUsers);
router.post('/users', authenticate, authorize('admin'), ctrl.createUser);

module.exports = router;
