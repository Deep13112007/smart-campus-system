const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { setupTestDb } = require('./testHelper');
const { closePool } = require('../src/config/db');

let app;

test.before(async () => {
  ({ app } = await setupTestDb());
});

test.after(async () => {
  await closePool();
});

test('Auth: rejects login with invalid credentials or missing fields', async () => {
  const missing = await request(app).post('/api/auth/login').send({ email: 'admin@smartcampus.edu' });
  assert.equal(missing.status, 400);

  const wrong = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@smartcampus.edu', password: 'WrongPassword!' });
  assert.equal(wrong.status, 401);
});

test('Auth & RBAC: Admin, Teacher, and Student login + role enforcement', async () => {
  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@smartcampus.edu', password: 'Admin@123' });
  assert.equal(adminLogin.status, 200);
  assert.ok(adminLogin.body.token);
  assert.equal(adminLogin.body.user.role, 'admin');

  const teacherLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'teacher@smartcampus.edu', password: 'Teacher@123' });
  assert.equal(teacherLogin.status, 200);
  assert.equal(teacherLogin.body.user.role, 'teacher');

  const studentLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'student@smartcampus.edu', password: 'Student@123' });
  assert.equal(studentLogin.status, 200);
  assert.equal(studentLogin.body.user.role, 'student');

  // Unauthenticated request blocked
  const unauth = await request(app).get('/api/students');
  assert.equal(unauth.status, 401);

  // Student cannot access admin overview or create departments
  const stuOverview = await request(app)
    .get('/api/dashboard/overview')
    .set('Authorization', `Bearer ${studentLogin.body.token}`);
  assert.equal(stuOverview.status, 403);

  const stuCreateDept = await request(app)
    .post('/api/departments')
    .set('Authorization', `Bearer ${studentLogin.body.token}`)
    .send({ dept_code: 'BIO', dept_name: 'Biotechnology' });
  assert.equal(stuCreateDept.status, 403);

  // Student CAN access their own student dashboard
  const stuDash = await request(app)
    .get('/api/dashboard/student')
    .set('Authorization', `Bearer ${studentLogin.body.token}`);
  assert.equal(stuDash.status, 200);
  assert.equal(stuDash.body.student.email, 'student@smartcampus.edu');
  assert.ok(stuDash.body.academics.cgpa > 0);

  // Teacher cannot delete students or run SQL runner, but CAN view admin overview
  const teacherOverview = await request(app)
    .get('/api/dashboard/overview')
    .set('Authorization', `Bearer ${teacherLogin.body.token}`);
  assert.equal(teacherOverview.status, 200);

  const teacherDbms = await request(app)
    .get('/api/dbms/schema')
    .set('Authorization', `Bearer ${teacherLogin.body.token}`);
  assert.equal(teacherDbms.status, 403);
});

test('Auth: Student registration prevents duplicate email and enforces student role', async () => {
  const reg = await request(app).post('/api/auth/register').send({
    full_name: 'New Test Student',
    email: 'new.student@smartcampus.edu',
    password: 'Password123',
    semester: 2,
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.role, 'student');
  assert.ok(reg.body.token);

  const dup = await request(app).post('/api/auth/register').send({
    full_name: 'Duplicate Student',
    email: 'new.student@smartcampus.edu',
    password: 'Password123',
  });
  assert.equal(dup.status, 409);
});
