const express = require('express');
const ctrl = require('../controllers/roomController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Timetable
router.get('/timetable', authenticate, ctrl.listTimetable);
router.post('/timetable', authenticate, authorize('admin'), ctrl.createTimetableSlot);
router.delete('/timetable/:id', authenticate, authorize('admin'), ctrl.deleteTimetableSlot);

// Room Bookings
router.get('/bookings', authenticate, ctrl.listBookings);
router.post('/bookings', authenticate, ctrl.createBooking);
router.patch('/bookings/:id/status', authenticate, ctrl.updateBookingStatus);
router.delete('/bookings/:id', authenticate, ctrl.deleteBooking);

// Rooms
router.get('/', authenticate, ctrl.listRooms);
router.post('/', authenticate, authorize('admin'), ctrl.createRoom);
router.put('/:id', authenticate, authorize('admin'), ctrl.updateRoom);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteRoom);

module.exports = router;
