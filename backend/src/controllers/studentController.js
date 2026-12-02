const { oracledb, query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');

exports.listStudents = asyncHandler(async (req, res) => {
  const { search, dept_id, semester } = req.query;
  const conditions = [];
  const binds = {};

  if (search && search.trim()) {
    conditions.push(
      `(LOWER(s.full_name) LIKE :q OR LOWER(s.enrollment_no) LIKE :q OR LOWER(s.email) LIKE :q OR LOWER(NVL(s.rfid_uid, '')) LIKE :q)`
    );
    binds.q = `%${search.trim().toLowerCase()}%`;
  }
  if (dept_id) {
    conditions.push(`s.dept_id = :dept_id`);
    binds.dept_id = Number(dept_id);
  }
  if (semester) {
    conditions.push(`s.semester = :semester`);
    binds.semester = Number(semester);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `SELECT
       s.student_id,
       s.enrollment_no,
       s.full_name,
       s.email,
       s.semester,
       s.dept_id,
       d.dept_name,
       s.rfid_uid,
       COUNT(DISTINCT e.enrollment_id) AS enrolled_courses
     FROM students s
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     LEFT JOIN enrollments e ON e.student_id = s.student_id
     ${whereClause}
     GROUP BY s.student_id, s.enrollment_no, s.full_name, s.email, s.semester, s.dept_id, d.dept_name, s.rfid_uid
     ORDER BY s.student_id DESC`,
    binds
  );

  res.json(result.rows);
});

exports.getStudentById = asyncHandler(async (req, res) => {
  const studentId = Number(req.params.id);
  const result = await query(
    `SELECT s.student_id, s.enrollment_no, s.full_name, s.email, s.semester, s.dept_id, d.dept_name, s.rfid_uid
     FROM students s
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     WHERE s.student_id = :student_id`,
    { student_id: studentId }
  );
  if (result.rows.length === 0) {
    throw httpError(404, 'Student not found.');
  }
  res.json(result.rows[0]);
});

exports.createStudent = asyncHandler(async (req, res) => {
  const { enrollment_no, full_name, email, semester, dept_id, rfid_uid } = req.body;
  if (!enrollment_no?.trim() || !full_name?.trim() || !email?.trim()) {
    throw httpError(400, 'Enrollment No, Full Name, and Email are required.');
  }
  const semNum = semester !== undefined && semester !== '' && semester !== null ? Number(semester) : null;
  if (semNum !== null && (semNum < 1 || semNum > 8 || Number.isNaN(semNum))) {
    throw httpError(400, 'Semester must be between 1 and 8.');
  }

  const result = await query(
    `INSERT INTO students (enrollment_no, full_name, email, semester, dept_id, rfid_uid)
     VALUES (:enrollment_no, :full_name, :email, :semester, :dept_id, :rfid_uid)
     RETURNING student_id INTO :id`,
    {
      enrollment_no: enrollment_no.trim().toUpperCase(),
      full_name: full_name.trim(),
      email: email.trim().toLowerCase(),
      semester: semNum,
      dept_id: dept_id ? Number(dept_id) : null,
      rfid_uid: rfid_uid && rfid_uid.trim() ? rfid_uid.trim().toUpperCase() : null,
      id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );

  const created = await query(
    `SELECT s.student_id, s.enrollment_no, s.full_name, s.email, s.semester, s.dept_id, d.dept_name, s.rfid_uid
     FROM students s
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     WHERE s.student_id = :id`,
    { id: result.outBinds.id[0] }
  );
  res.status(201).json(created.rows[0]);
});

exports.updateStudent = asyncHandler(async (req, res) => {
  const studentId = Number(req.params.id);
  const { enrollment_no, full_name, email, semester, dept_id, rfid_uid } = req.body;
  if (!enrollment_no?.trim() || !full_name?.trim() || !email?.trim()) {
    throw httpError(400, 'Enrollment No, Full Name, and Email are required.');
  }
  const semNum = semester !== undefined && semester !== '' && semester !== null ? Number(semester) : null;
  if (semNum !== null && (semNum < 1 || semNum > 8 || Number.isNaN(semNum))) {
    throw httpError(400, 'Semester must be between 1 and 8.');
  }

  const result = await query(
    `UPDATE students
     SET enrollment_no = :enrollment_no,
         full_name = :full_name,
         email = :email,
         semester = :semester,
         dept_id = :dept_id,
         rfid_uid = :rfid_uid
     WHERE student_id = :student_id`,
    {
      student_id: studentId,
      enrollment_no: enrollment_no.trim().toUpperCase(),
      full_name: full_name.trim(),
      email: email.trim().toLowerCase(),
      semester: semNum,
      dept_id: dept_id ? Number(dept_id) : null,
      rfid_uid: rfid_uid && rfid_uid.trim() ? rfid_uid.trim().toUpperCase() : null,
    }
  );
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Student not found.');
  }

  const updated = await query(
    `SELECT s.student_id, s.enrollment_no, s.full_name, s.email, s.semester, s.dept_id, d.dept_name, s.rfid_uid
     FROM students s
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     WHERE s.student_id = :id`,
    { id: studentId }
  );
  res.json(updated.rows[0]);
});

exports.deleteStudent = asyncHandler(async (req, res) => {
  const studentId = Number(req.params.id);
  const result = await query(`DELETE FROM students WHERE student_id = :student_id`, {
    student_id: studentId,
  });
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Student not found.');
  }
  res.json({ deleted: true, student_id: studentId });
});
