const { query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const {
  VALID_GRADES,
  GRADE_POINTS,
  computeGradeFromMarks,
  requirePositiveInt,
} = require('../utils/validation');

exports.listEnrollments = asyncHandler(async (req, res) => {
  const { student_id, course_id, grade, search } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 12);
  const conditions = [];
  const params = [];

  if (req.user.role === 'student' && req.user.student_id) {
    params.push(req.user.student_id);
    conditions.push(`e.student_id = $${params.length}`);
  } else if (student_id) {
    params.push(Number(student_id));
    conditions.push(`e.student_id = $${params.length}`);
  }

  if (course_id) {
    params.push(Number(course_id));
    conditions.push(`e.course_id = $${params.length}`);
  }
  if (grade && VALID_GRADES.includes(grade.toUpperCase())) {
    params.push(grade.toUpperCase());
    conditions.push(`e.grade = $${params.length}`);
  }
  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(s.full_name) LIKE $${params.length} OR LOWER(s.enrollment_no) LIKE $${params.length} OR LOWER(c.course_code) LIKE $${params.length} OR LOWER(c.course_name) LIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM enrollments e
     JOIN students s ON s.student_id = e.student_id
     JOIN courses c ON c.course_id = e.course_id
     ${whereClause}`,
    params
  );

  params.push(limit, offset);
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
       e.marks,
       e.grade,
       e.grade_points,
       e.remarks,
       e.updated_at
     FROM enrollments e
     JOIN students s ON s.student_id = e.student_id
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     JOIN courses c ON c.course_id = e.course_id
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     ${whereClause}
     ORDER BY e.enrollment_id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.createEnrollment = asyncHandler(async (req, res) => {
  const { student_id, course_id, marks, grade, remarks } = req.body;
  if (!student_id || !course_id) {
    throw httpError(400, 'Both student_id and course_id are required.');
  }

  const existing = await query(
    'SELECT enrollment_id FROM enrollments WHERE student_id = $1 AND course_id = $2',
    [Number(student_id), Number(course_id)]
  );
  if (existing.rows.length > 0) {
    throw httpError(409, 'Student is already enrolled in this course.');
  }

  let finalMarks = null;
  let finalGrade = 'NA';
  let finalPoints = null;

  if (marks !== undefined && marks !== null && marks !== '') {
    const computed = computeGradeFromMarks(marks);
    finalMarks = computed.marks;
    finalGrade = computed.grade;
    finalPoints = computed.grade_points;
  } else if (grade && grade.trim()) {
    const clean = grade.trim().toUpperCase();
    if (!VALID_GRADES.includes(clean)) {
      throw httpError(400, `Grade must be one of: ${VALID_GRADES.join(', ')}`);
    }
    finalGrade = clean;
    finalPoints = GRADE_POINTS[clean];
  }

  const insertRes = await query(
    `INSERT INTO enrollments (student_id, course_id, marks, grade, grade_points, remarks)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING enrollment_id`,
    [Number(student_id), Number(course_id), finalMarks, finalGrade, finalPoints, remarks ? remarks.trim() : null]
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
       e.marks,
       e.grade,
       e.grade_points,
       e.remarks
     FROM enrollments e
     JOIN students s ON s.student_id = e.student_id
     JOIN courses c ON c.course_id = e.course_id
     WHERE e.enrollment_id = $1`,
    [insertRes.rows[0].enrollment_id]
  );

  res.status(201).json(created.rows[0]);
});

exports.updateGrade = asyncHandler(async (req, res) => {
  const enrollmentId = requirePositiveInt(req.params.id, 'Enrollment ID');
  const { marks, grade, remarks } = req.body;

  let finalMarks = null;
  let finalGrade = 'NA';
  let finalPoints = null;

  if (marks !== undefined && marks !== null && marks !== '') {
    const computed = computeGradeFromMarks(marks);
    finalMarks = computed.marks;
    finalGrade = computed.grade;
    finalPoints = computed.grade_points;
    if (grade && VALID_GRADES.includes(grade.trim().toUpperCase())) {
      finalGrade = grade.trim().toUpperCase();
      finalPoints = GRADE_POINTS[finalGrade];
    }
  } else if (grade && grade.trim()) {
    const cleanGrade = grade.trim().toUpperCase();
    if (!VALID_GRADES.includes(cleanGrade)) {
      throw httpError(400, `Grade must be one of: ${VALID_GRADES.join(', ')}`);
    }
    finalGrade = cleanGrade;
    finalPoints = GRADE_POINTS[cleanGrade];
  } else {
    throw httpError(400, 'Provide marks (0-100) or a valid grade.');
  }

  const result = await query(
    `UPDATE enrollments
     SET marks = COALESCE($1, marks),
         grade = $2,
         grade_points = $3,
         remarks = COALESCE($4, remarks),
         updated_at = CURRENT_TIMESTAMP
     WHERE enrollment_id = $5
     RETURNING enrollment_id, marks, grade, grade_points, remarks, updated_at`,
    [finalMarks, finalGrade, finalPoints, remarks !== undefined ? (remarks ? remarks.trim() : null) : null, enrollmentId]
  );
  if (result.rows.length === 0) {
    throw httpError(404, 'Enrollment record not found.');
  }

  res.json(result.rows[0]);
});

exports.deleteEnrollment = asyncHandler(async (req, res) => {
  const enrollmentId = requirePositiveInt(req.params.id, 'Enrollment ID');
  const result = await query('DELETE FROM enrollments WHERE enrollment_id = $1', [enrollmentId]);
  if (result.rowCount === 0) {
    throw httpError(404, 'Enrollment record not found.');
  }
  res.json({ deleted: true, enrollment_id: enrollmentId });
});
