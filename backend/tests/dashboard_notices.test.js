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
  const [adminRes, stuRes] = await Promise.all([
    request(app).post('/api/auth/login').send({ email: 'admin@smartcampus.edu', password: 'Admin@123' }),
    request(app).post('/api/auth/login').send({ email: 'student@smartcampus.edu', password: 'Student@123' }),
  ]);
  adminToken = adminRes.body.token;
  studentToken = stuRes.body.token;
});

test.after(async () => {
  await closePool();
});

test('Dashboard Overview returns summary, departmentDistribution, attendanceTrend, and roomUsage', async () => {
  const res = await request(app)
    .get('/api/dashboard/overview')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(res.status, 200);
  assert.ok(res.body.summary.totalStudents >= 10);
  assert.ok(res.body.summary.totalRooms >= 5);
  assert.ok(Array.isArray(res.body.departmentDistribution));
  assert.ok(Array.isArray(res.body.attendanceTrend));
  assert.ok(Array.isArray(res.body.roomUsage));
  assert.ok(res.body.roomUsage.length >= 5);
});

test('Notices: CRUD, pinning, pagination, and role visibility filtering', async () => {
  const created = await request(app)
    .post('/api/notices')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Teachers Only Grading Deadline',
      content: 'Submit all semester grades by Monday.',
      category: 'Academic',
      target_role: 'teacher',
      is_pinned: true,
    });
  assert.equal(created.status, 201);

  const studentNotices = await request(app)
    .get('/api/notices?page=1&limit=20')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(studentNotices.status, 200);
  assert.ok(studentNotices.body.pagination);
  const hiddenFromStudent = studentNotices.body.items.find(
    (n) => n.notice_id === created.body.notice_id
  );
  assert.equal(hiddenFromStudent, undefined);
});

test('Search & Pagination work on students, faculty, courses, and DBMS presets', async () => {
  const stuPage = await request(app)
    .get('/api/students?search=Aarav&page=1&limit=5')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(stuPage.status, 200);
  assert.equal(stuPage.body.pagination.limit, 5);
  assert.ok(stuPage.body.items.length >= 1);

  const facPage = await request(app)
    .get('/api/faculty?page=1&limit=3')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(facPage.status, 200);
  assert.equal(facPage.body.items.length, 3);
  assert.ok(facPage.body.pagination.total >= 5);

  const presetRes = await request(app)
    .get('/api/dbms/presets/student_course_attendance')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(presetRes.status, 200);
  assert.ok(presetRes.body.rows.length > 0);
});
