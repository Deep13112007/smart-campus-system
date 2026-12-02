const { oracledb, query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');

exports.listEnrollments = asyncHandler(async (req, res) => {
  const { student_id, course_id, search } = req.query;
  const conditions = [];
  const binds = {};

  if (student_id) {
    conditions.push(`e.student_id = :student_id`);
    binds.student_id = Number(student_id);
  }
  if (course_id) {
    conditions.push(`e.course_id = :course_id`);
    binds.course_id = Number(course_id);
  }
  if (search && search.trim()) {
    conditions.push(
      `(LOWER(s.full_name) LIKE :q OR LOWER(s.enrollment_no) LIKE :q OR LOWER(c.course_code) LIKE :q OR LOWER(c.course_name) LIKE :q)`
    );
    binds.q = `%${search.trim().toLowerCase()}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `SELECT
       e.enrollment_id,
       e.student_id,
       s.enrollment_no,
       s.full_name AS student_name,
       s.semester,
       d.dept_name AS student_dept,
       e.course_id,
       c.course_code,
       c.course_name,
       c.credits,
       f.name AS faculty_name,
       e.grade
     FROM enrollments e
     JOIN students s ON s.student_id = e.student_id
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     JOIN courses c ON c.course_id = e.course_id
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     ${whereClause}
     ORDER BY e.enrollment_id DESC`,
    binds
  );

  res.json(result.rows);
});

exports.createEnrollment = asyncHandler(async (req, res) => {
  const { student_id, course_id, grade } = req.body;
  if (!student_id || !course_id) {
    throw httpError(400, 'Both student_id and course_id are required.');
  }

  const existing = await query(
    `SELECT enrollment_id FROM enrollments WHERE student_id = :student_id AND course_id = :course_id`,
    { student_id: Number(student_id), course_id: Number(course_id) }
  );
  if (existing.rows.length > 0) {
    throw httpError(409, 'Student is already enrolled in this course.');
  }

  const result = await query(
    `INSERT INTO enrollments (student_id, course_id, grade)
     VALUES (:student_id, :course_id, :grade)
     RETURNING enrollment_id INTO :id`,
    {
      student_id: Number(student_id),
      course_id: Number(course_id),
      grade: grade && grade.trim() ? grade.trim().toUpperCase() : 'NA',
      id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );

  const created = await query(
    `SELECT
       e.enrollment_id,
       e.student_id,
       s.enrollment_no,
       s.full_name AS student_name,
       e.course_id,
       c.course_code,
       c.course_name,
       c.credits,
       e.grade
     FROM enrollments e
     JOIN students s ON s.student_id = e.student_id
     JOIN courses c ON c.course_id = e.course_id
     WHERE e.enrollment_id = :id`,
    { id: result.outBinds.id[0] }
  );

  res.status(201).json(created.rows[0]);
});

exports.updateGrade = asyncHandler(async (req, res) => {
  const enrollmentId = Number(req.params.id);
  const { grade } = req.body;
  if (!grade || !grade.trim()) {
    throw httpError(400, 'Grade is required.');
  }

  const cleanGrade = grade.trim().toUpperCase();
  if (cleanGrade.length > 5) {
    throw httpError(400, 'Grade must be at most 5 characters.');
  }

  const result = await query(
    `UPDATE enrollments SET grade = :grade WHERE enrollment_id = :enrollment_id`,
    { enrollment_id: enrollmentId, grade: cleanGrade }
  );
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Enrollment record not found.');
  }

  res.json({ enrollment_id: enrollmentId, grade: cleanGrade });
});

exports.deleteEnrollment = asyncHandler(async (req, res) => {
  const enrollmentId = Number(req.params.id);
  const result = await query(`DELETE FROM enrollments WHERE enrollment_id = :enrollment_id`, {
    enrollment_id: enrollmentId,
  });
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Enrollment record not found.');
  }
  res.json({ deleted: true, enrollment_id: enrollmentId });
});
