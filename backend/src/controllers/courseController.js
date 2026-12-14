const { query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { requirePositiveInt } = require('../utils/validation');

exports.listCourses = asyncHandler(async (req, res) => {
  const { search, dept_id, faculty_id, semester } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 12);
  const conditions = [];
  const params = [];

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(c.course_code) LIKE $${params.length} OR LOWER(c.course_name) LIKE $${params.length} OR LOWER(COALESCE(f.name, '')) LIKE $${params.length})`
    );
  }
  if (dept_id) {
    params.push(Number(dept_id));
    conditions.push(`c.dept_id = $${params.length}`);
  }
  if (faculty_id) {
    params.push(Number(faculty_id));
    conditions.push(`c.faculty_id = $${params.length}`);
  }
  if (semester) {
    params.push(Number(semester));
    conditions.push(`c.semester = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM courses c
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     ${whereClause}`,
    params
  );

  params.push(limit, offset);
  const result = await query(
    `SELECT
       c.course_id,
       c.course_code,
       c.course_name,
       c.credits,
       c.semester,
       c.dept_id,
       d.dept_code,
       d.dept_name,
       c.faculty_id,
       f.name AS faculty_name,
       f.designation AS faculty_designation,
       COUNT(DISTINCT e.enrollment_id)::int AS enrolled_count
     FROM courses c
     LEFT JOIN departments d ON d.dept_id = c.dept_id
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     LEFT JOIN enrollments e ON e.course_id = c.course_id
     ${whereClause}
     GROUP BY c.course_id, c.course_code, c.course_name, c.credits, c.semester, c.dept_id, d.dept_code, d.dept_name, c.faculty_id, f.name, f.designation
     ORDER BY c.course_code ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.createCourse = asyncHandler(async (req, res) => {
  const { course_code, course_name, credits, semester = 1, dept_id, faculty_id } = req.body;
  if (!course_code?.trim() || !course_name?.trim() || credits === undefined || credits === '') {
    throw httpError(400, 'Course code, course name, and credits are required.');
  }
  const creditsNum = Number(credits);
  const semNum = Number(semester);
  if (!Number.isInteger(creditsNum) || creditsNum < 1 || creditsNum > 10) {
    throw httpError(400, 'Credits must be an integer between 1 and 10.');
  }
  if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
    throw httpError(400, 'Semester must be between 1 and 8.');
  }
  if (!dept_id) {
    throw httpError(400, 'Department is required for a course.');
  }

  const insertRes = await query(
    `INSERT INTO courses (course_code, course_name, credits, semester, dept_id, faculty_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING course_id`,
    [
      course_code.trim().toUpperCase(),
      course_name.trim(),
      creditsNum,
      semNum,
      Number(dept_id),
      faculty_id ? Number(faculty_id) : null,
    ]
  );

  const created = await query(
    `SELECT c.course_id, c.course_code, c.course_name, c.credits, c.semester, c.dept_id, d.dept_code, d.dept_name, c.faculty_id, f.name AS faculty_name
     FROM courses c
     LEFT JOIN departments d ON d.dept_id = c.dept_id
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     WHERE c.course_id = $1`,
    [insertRes.rows[0].course_id]
  );
  res.status(201).json(created.rows[0]);
});

exports.updateCourse = asyncHandler(async (req, res) => {
  const courseId = requirePositiveInt(req.params.id, 'Course ID');
  const { course_code, course_name, credits, semester = 1, dept_id, faculty_id } = req.body;
  if (!course_code?.trim() || !course_name?.trim() || credits === undefined || credits === '') {
    throw httpError(400, 'Course code, course name, and credits are required.');
  }
  const creditsNum = Number(credits);
  const semNum = Number(semester);
  if (!Number.isInteger(creditsNum) || creditsNum < 1 || creditsNum > 10) {
    throw httpError(400, 'Credits must be an integer between 1 and 10.');
  }
  if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
    throw httpError(400, 'Semester must be between 1 and 8.');
  }

  const result = await query(
    `UPDATE courses
     SET course_code = $1,
         course_name = $2,
         credits = $3,
         semester = $4,
         dept_id = $5,
         faculty_id = $6
     WHERE course_id = $7
     RETURNING course_id`,
    [
      course_code.trim().toUpperCase(),
      course_name.trim(),
      creditsNum,
      semNum,
      Number(dept_id),
      faculty_id ? Number(faculty_id) : null,
      courseId,
    ]
  );
  if (result.rows.length === 0) {
    throw httpError(404, 'Course not found.');
  }

  const updated = await query(
    `SELECT c.course_id, c.course_code, c.course_name, c.credits, c.semester, c.dept_id, d.dept_code, d.dept_name, c.faculty_id, f.name AS faculty_name
     FROM courses c
     LEFT JOIN departments d ON d.dept_id = c.dept_id
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     WHERE c.course_id = $1`,
    [courseId]
  );
  res.json(updated.rows[0]);
});

exports.assignFaculty = asyncHandler(async (req, res) => {
  const courseId = requirePositiveInt(req.params.id, 'Course ID');
  const { faculty_id } = req.body;

  const result = await query(
    'UPDATE courses SET faculty_id = $1 WHERE course_id = $2 RETURNING course_id',
    [faculty_id ? Number(faculty_id) : null, courseId]
  );
  if (result.rows.length === 0) {
    throw httpError(404, 'Course not found.');
  }

  const updated = await query(
    `SELECT c.course_id, c.course_code, c.course_name, c.credits, c.semester, c.dept_id, d.dept_code, d.dept_name, c.faculty_id, f.name AS faculty_name
     FROM courses c
     LEFT JOIN departments d ON d.dept_id = c.dept_id
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     WHERE c.course_id = $1`,
    [courseId]
  );
  res.json(updated.rows[0]);
});

exports.deleteCourse = asyncHandler(async (req, res) => {
  const courseId = requirePositiveInt(req.params.id, 'Course ID');
  const result = await query('DELETE FROM courses WHERE course_id = $1', [courseId]);
  if (result.rowCount === 0) {
    throw httpError(404, 'Course not found.');
  }
  res.json({ deleted: true, course_id: courseId });
});
