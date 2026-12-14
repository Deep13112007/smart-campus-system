const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { setupTestDb } = require('./testHelper');
const { closePool } = require('../src/config/db');

let app;
let adminToken;
let studentToken;

test.before(async () => {
  ({ app } = await setupTestDb());
  const adminRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@smartcampus.edu', password: 'Admin@123' });
  adminToken = adminRes.body.token;

  const stuRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'student@smartcampus.edu', password: 'Student@123' });
  studentToken = stuRes.body.token;
});

test.after(async () => {
  await closePool();
});

test('Room Bookings: creates valid booking and blocks overlapping booking clash', async () => {
  const roomsRes = await request(app)
    .get('/api/rooms')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(roomsRes.status, 200);
  const room = roomsRes.body.items.find((r) => r.room_code === 'SEM-302');
  assert.ok(room);

  // Pick a Sunday so weekly Mon-Sat timetable does not interfere
  const testDate = '2027-01-10'; // Sunday

  const created = await request(app)
    .post('/api/rooms/bookings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      room_id: room.room_id,
      title: 'Robotics Club Planning',
      purpose: 'Annual competition prep',
      booking_date: testDate,
      start_time: '10:00',
      end_time: '12:00',
    });
  assert.equal(created.status, 201);
  assert.equal(created.body.status, 'Approved');

  // Overlapping slot (11:00 - 13:00) must return 409 Conflict
  const clash = await request(app)
    .post('/api/rooms/bookings')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      room_id: room.room_id,
      title: 'Debate Practice',
      booking_date: testDate,
      start_time: '11:00',
      end_time: '13:00',
    });
  assert.equal(clash.status, 409);
  assert.match(clash.body.error, /clash/i);

  // Adjacent slot (12:00 - 13:30) must succeed without clash
  const adjacent = await request(app)
    .post('/api/rooms/bookings')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      room_id: room.room_id,
      title: 'Adjacent Study Group',
      booking_date: testDate,
      start_time: '12:00',
      end_time: '13:30',
    });
  assert.equal(adjacent.status, 201);
  assert.equal(adjacent.body.status, 'Pending');

  // Cancelling the first booking frees up 10:00 - 12:00
  const cancelRes = await request(app)
    .patch(`/api/rooms/bookings/${created.body.booking_id}/status`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'Cancelled' });
  assert.equal(cancelRes.status, 200);

  const rebook = await request(app)
    .post('/api/rooms/bookings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      room_id: room.room_id,
      title: 'Rebooked Session',
      booking_date: testDate,
      start_time: '10:00',
      end_time: '12:00',
    });
  assert.equal(rebook.status, 201);
});

test('Room Bookings: detects clash against scheduled academic timetable slot', async () => {
  const roomsRes = await request(app)
    .get('/api/rooms')
    .set('Authorization', `Bearer ${adminToken}`);
  const lh101 = roomsRes.body.items.find((r) => r.room_code === 'LH-101');
  assert.ok(lh101);

  // LH-101 has CS301 on Mon 09:00-10:30 in seed data. 2027-01-11 is a Monday.
  const timetableClash = await request(app)
    .post('/api/rooms/bookings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      room_id: lh101.room_id,
      title: 'Guest Lecture Over Scheduled Class',
      booking_date: '2027-01-11',
      start_time: '09:30',
      end_time: '10:15',
    });
  assert.equal(timetableClash.status, 409);
  assert.match(timetableClash.body.error, /Timetable clash/i);
});

test('Timetable: rejects invalid times and detects teacher & room clashes', async () => {
  const coursesRes = await request(app)
    .get('/api/courses')
    .set('Authorization', `Bearer ${adminToken}`);
  const roomsRes = await request(app)
    .get('/api/rooms')
    .set('Authorization', `Bearer ${adminToken}`);

  const course = coursesRes.body.items[0];
  const room = roomsRes.body.items.find((r) => r.room_code === 'LH-101');

  // Invalid end_time <= start_time
  const badTime = await request(app)
    .post('/api/rooms/timetable')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      course_id: course.course_id,
      room_id: room.room_id,
      day_of_week: 'Sat',
      start_time: '14:00',
      end_time: '13:00',
    });
  assert.equal(badTime.status, 400);

  // Room clash on Mon 09:00-10:30 at LH-101
  const clash = await request(app)
    .post('/api/rooms/timetable')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      course_id: course.course_id,
      room_id: room.room_id,
      day_of_week: 'Mon',
      start_time: '09:30',
      end_time: '11:00',
    });
  assert.equal(clash.status, 409);
});
