const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { setupTestDb } = require('./testHelper');
const { closePool } = require('../src/config/db');

let app;
let teacherToken;
let studentToken;
let adminToken;

test.before(async () => {
  ({ app } = await setupTestDb());
  const [adminRes, teacherRes, stuRes] = await Promise.all([
    request(app).post('/api/auth/login').send({ email: 'admin@smartcampus.edu', password: 'Admin@123' }),
    request(app).post('/api/auth/login').send({ email: 'teacher@smartcampus.edu', password: 'Teacher@123' }),
    request(app).post('/api/auth/login').send({ email: 'student@smartcampus.edu', password: 'Student@123' }),
  ]);
  adminToken = adminRes.body.token;
  teacherToken = teacherRes.body.token;
  studentToken = stuRes.body.token;
});

test.after(async () => {
  await closePool();
});

test('Attendance: RFID scan inserts then updates idempotently on same course/date', async () => {
  const coursesRes = await request(app)
    .get('/api/courses')
    .set('Authorization', `Bearer ${teacherToken}`);
  const cs301 = coursesRes.body.items.find((c) => c.course_code === 'CS301');
  assert.ok(cs301);

  const scanDate = '2027-02-01';

  const first = await request(app)
    .post('/api/attendance/scan')
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({
      identifier: 'RFID-1001',
      course_id: cs301.course_id,
      attendance_date: scanDate,
      status: 'Present',
    });
  assert.equal(first.status, 201);
  assert.equal(first.body.action, 'inserted');
  assert.equal(first.body.record.status, 'Present');

  const second = await request(app)
    .post('/api/attendance/scan')
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({
      identifier: 'CS2024001',
      course_id: cs301.course_id,
      attendance_date: scanDate,
      status: 'Late',
    });
  assert.equal(second.status, 200);
  assert.equal(second.body.action, 'updated');
  assert.equal(second.body.record.status, 'Late');

  // Student cannot mark attendance
  const forbidden = await request(app)
    .post('/api/attendance/scan')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      identifier: 'RFID-1001',
      course_id: cs301.course_id,
      attendance_date: scanDate,
      status: 'Present',
    });
  assert.equal(forbidden.status, 403);
});

test('Attendance: Bulk roll-call and percentage report calculation', async () => {
  const [studentsRes, coursesRes] = await Promise.all([
    request(app).get('/api/students?limit=5').set('Authorization', `Bearer ${teacherToken}`),
    request(app).get('/api/courses').set('Authorization', `Bearer ${teacherToken}`),
  ]);
  const course = coursesRes.body.items.find((c) => c.course_code === 'MB102');
  const students = studentsRes.body.items.slice(0, 2);

  const bulk = await request(app)
    .post('/api/attendance/bulk')
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({
      course_id: course.course_id,
      attendance_date: '2027-02-02',
      records: [
        { student_id: students[0].student_id, status: 'Present' },
        { student_id: students[1].student_id, status: 'Absent' },
      ],
    });
  assert.equal(bulk.status, 200);
  assert.equal(bulk.body.total, 2);

  const report = await request(app)
    .get(`/api/attendance/report?course_id=${course.course_id}`)
    .set('Authorization', `Bearer ${teacherToken}`);
  assert.equal(report.status, 200);
  const s0Row = report.body.items.find((r) => r.student_id === students[0].student_id);
  const s1Row = report.body.items.find((r) => r.student_id === students[1].student_id);
  assert.equal(s0Row.attendance_pct, 100);
  assert.equal(s1Row.attendance_pct, 0);
});

test('Library & Grades: transactional issue/return and automatic grade calculation', async () => {
  // Library borrow & return
  const libRes = await request(app)
    .get('/api/library/resources')
    .set('Authorization', `Bearer ${studentToken}`);
  const book = libRes.body.items.find((r) => r.available_copies > 0);
  const beforeAvail = book.available_copies;

  const issue = await request(app)
    .post('/api/library/loans')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ resource_id: book.resource_id });
  assert.equal(issue.status, 201);

  const libAfterIssue = await request(app)
    .get('/api/library/resources')
    .set('Authorization', `Bearer ${studentToken}`);
  const bookAfterIssue = libAfterIssue.body.items.find((r) => r.resource_id === book.resource_id);
  assert.equal(bookAfterIssue.available_copies, beforeAvail - 1);

  const ret = await request(app)
    .patch(`/api/library/loans/${issue.body.loan_id}/return`)
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(ret.status, 200);
  assert.equal(ret.body.status, 'Returned');

  // Grade calculation from marks
  const enrRes = await request(app)
    .get('/api/enrollments?limit=5')
    .set('Authorization', `Bearer ${adminToken}`);
  const enrollment = enrRes.body.items[0];
  const gradeUpd = await request(app)
    .patch(`/api/enrollments/${enrollment.enrollment_id}/grade`)
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({ marks: 94, remarks: 'Excellent final exam' });
  assert.equal(gradeUpd.status, 200);
  assert.equal(gradeUpd.body.grade, 'A+');
  assert.equal(Number(gradeUpd.body.grade_points), 10);
});
