const { query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { isValidEmail, requirePositiveInt } = require('../utils/validation');

exports.listStudents = asyncHandler(async (req, res) => {
  const { search, dept_id, semester } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 10);
  const conditions = [];
  const params = [];

  if (req.user.role === 'student' && req.user.student_id) {
    params.push(req.user.student_id);
    conditions.push(`s.student_id = $${params.length}`);
  }
  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(s.full_name) LIKE $${params.length} OR LOWER(s.enrollment_no) LIKE $${params.length} OR LOWER(s.email) LIKE $${params.length} OR LOWER(COALESCE(s.rfid_uid, '')) LIKE $${params.length})`
    );
  }
  if (dept_id) {
    params.push(Number(dept_id));
    conditions.push(`s.dept_id = $${params.length}`);
  }
  if (semester) {
    params.push(Number(semester));
    conditions.push(`s.semester = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM students s ${whereClause}`, params);

  params.push(limit, offset);
  const result = await query(
    `SELECT
       s.student_id,
       s.enrollment_no,
       s.full_name,
       s.email,
       s.phone,
       s.semester,
       s.dept_id,
       d.dept_code,
       d.dept_name,
       s.rfid_uid,
       s.created_at,
       COUNT(DISTINCT e.enrollment_id)::int AS enrolled_courses
     FROM students s
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     LEFT JOIN enrollments e ON e.student_id = s.student_id
     ${whereClause}
     GROUP BY s.student_id, s.enrollment_no, s.full_name, s.email, s.phone, s.semester, s.dept_id, d.dept_code, d.dept_name, s.rfid_uid, s.created_at
     ORDER BY s.student_id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.getStudentById = asyncHandler(async (req, res) => {
  const studentId = requirePositiveInt(req.params.id, 'Student ID');
  if (req.user.role === 'student' && req.user.student_id !== studentId) {
    throw httpError(403, 'You can only view your own student profile.');
  }

  const result = await query(
    `SELECT s.student_id, s.enrollment_no, s.full_name, s.email, s.phone, s.semester, s.dept_id, d.dept_code, d.dept_name, s.rfid_uid, s.created_at
     FROM students s
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     WHERE s.student_id = $1`,
    [studentId]
  );
  if (result.rows.length === 0) {
    throw httpError(404, 'Student not found.');
  }
  res.json(result.rows[0]);
});

exports.createStudent = asyncHandler(async (req, res) => {
  const { enrollment_no, full_name, email, phone, semester = 1, dept_id, rfid_uid } = req.body;
  if (!enrollment_no?.trim() || !full_name?.trim() || !isValidEmail(email)) {
    throw httpError(400, 'Enrollment No, Full Name, and a valid Email are required.');
  }
  const semNum = Number(semester);
  if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
    throw httpError(400, 'Semester must be an integer between 1 and 8.');
  }

  const insertRes = await query(
    `INSERT INTO students (enrollment_no, full_name, email, phone, semester, dept_id, rfid_uid)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING student_id`,
    [
      enrollment_no.trim().toUpperCase(),
      full_name.trim(),
      email.trim().toLowerCase(),
      phone ? phone.trim() : null,
      semNum,
      dept_id ? Number(dept_id) : null,
      rfid_uid && rfid_uid.trim() ? rfid_uid.trim().toUpperCase() : null,
    ]
  );

  const created = await query(
    `SELECT s.student_id, s.enrollment_no, s.full_name, s.email, s.phone, s.semester, s.dept_id, d.dept_code, d.dept_name, s.rfid_uid, s.created_at
     FROM students s
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     WHERE s.student_id = $1`,
    [insertRes.rows[0].student_id]
  );
  res.status(201).json(created.rows[0]);
});

exports.updateStudent = asyncHandler(async (req, res) => {
  const studentId = requirePositiveInt(req.params.id, 'Student ID');
  const { enrollment_no, full_name, email, phone, semester = 1, dept_id, rfid_uid } = req.body;
  if (!enrollment_no?.trim() || !full_name?.trim() || !isValidEmail(email)) {
    throw httpError(400, 'Enrollment No, Full Name, and a valid Email are required.');
  }
  const semNum = Number(semester);
  if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
    throw httpError(400, 'Semester must be an integer between 1 and 8.');
  }

  const result = await query(
    `UPDATE students
     SET enrollment_no = $1,
         full_name = $2,
         email = $3,
         phone = $4,
         semester = $5,
         dept_id = $6,
         rfid_uid = $7
     WHERE student_id = $8
     RETURNING student_id`,
    [
      enrollment_no.trim().toUpperCase(),
      full_name.trim(),
      email.trim().toLowerCase(),
      phone ? phone.trim() : null,
      semNum,
      dept_id ? Number(dept_id) : null,
      rfid_uid && rfid_uid.trim() ? rfid_uid.trim().toUpperCase() : null,
      studentId,
    ]
  );
  if (result.rows.length === 0) {
    throw httpError(404, 'Student not found.');
  }

  const updated = await query(
    `SELECT s.student_id, s.enrollment_no, s.full_name, s.email, s.phone, s.semester, s.dept_id, d.dept_code, d.dept_name, s.rfid_uid, s.created_at
     FROM students s
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     WHERE s.student_id = $1`,
    [studentId]
  );
  res.json(updated.rows[0]);
});

exports.deleteStudent = asyncHandler(async (req, res) => {
  const studentId = requirePositiveInt(req.params.id, 'Student ID');
  const result = await query('DELETE FROM students WHERE student_id = $1', [studentId]);
  if (result.rowCount === 0) {
    throw httpError(404, 'Student not found.');
  }
  res.json({ deleted: true, student_id: studentId });
});
