const { oracledb, query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');

exports.listCourses = asyncHandler(async (req, res) => {
  const { search, dept_id, faculty_id } = req.query;
  const conditions = [];
  const binds = {};

  if (search && search.trim()) {
    conditions.push(`(LOWER(c.course_code) LIKE :q OR LOWER(c.course_name) LIKE :q)`);
    binds.q = `%${search.trim().toLowerCase()}%`;
  }
  if (dept_id) {
    conditions.push(`c.dept_id = :dept_id`);
    binds.dept_id = Number(dept_id);
  }
  if (faculty_id) {
    conditions.push(`c.faculty_id = :faculty_id`);
    binds.faculty_id = Number(faculty_id);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `SELECT
       c.course_id,
       c.course_code,
       c.course_name,
       c.credits,
       c.dept_id,
       d.dept_name,
       c.faculty_id,
       f.name AS faculty_name,
       f.designation AS faculty_designation,
       COUNT(DISTINCT e.enrollment_id) AS enrolled_count
     FROM courses c
     LEFT JOIN departments d ON d.dept_id = c.dept_id
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     LEFT JOIN enrollments e ON e.course_id = c.course_id
     ${whereClause}
     GROUP BY c.course_id, c.course_code, c.course_name, c.credits, c.dept_id, d.dept_name, c.faculty_id, f.name, f.designation
     ORDER BY c.course_code ASC`,
    binds
  );

  res.json(result.rows);
});

exports.createCourse = asyncHandler(async (req, res) => {
  const { course_code, course_name, credits, dept_id, faculty_id } = req.body;
  if (!course_code?.trim() || !course_name?.trim() || credits === undefined || credits === '') {
    throw httpError(400, 'Course code, course name, and credits are required.');
  }
  if (!dept_id) {
    throw httpError(400, 'Department is required for a course.');
  }

  const result = await query(
    `INSERT INTO courses (course_code, course_name, credits, dept_id, faculty_id)
     VALUES (:course_code, :course_name, :credits, :dept_id, :faculty_id)
     RETURNING course_id INTO :id`,
    {
      course_code: course_code.trim().toUpperCase(),
      course_name: course_name.trim(),
      credits: Number(credits),
      dept_id: Number(dept_id),
      faculty_id: faculty_id ? Number(faculty_id) : null,
      id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );

  const created = await query(
    `SELECT c.course_id, c.course_code, c.course_name, c.credits, c.dept_id, d.dept_name, c.faculty_id, f.name AS faculty_name
     FROM courses c
     LEFT JOIN departments d ON d.dept_id = c.dept_id
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     WHERE c.course_id = :id`,
    { id: result.outBinds.id[0] }
  );
  res.status(201).json(created.rows[0]);
});

exports.updateCourse = asyncHandler(async (req, res) => {
  const courseId = Number(req.params.id);
  const { course_code, course_name, credits, dept_id, faculty_id } = req.body;
  if (!course_code?.trim() || !course_name?.trim() || credits === undefined || credits === '') {
    throw httpError(400, 'Course code, course name, and credits are required.');
  }

  const result = await query(
    `UPDATE courses
     SET course_code = :course_code,
         course_name = :course_name,
         credits = :credits,
         dept_id = :dept_id,
         faculty_id = :faculty_id
     WHERE course_id = :course_id`,
    {
      course_id: courseId,
      course_code: course_code.trim().toUpperCase(),
      course_name: course_name.trim(),
      credits: Number(credits),
      dept_id: dept_id ? Number(dept_id) : null,
      faculty_id: faculty_id ? Number(faculty_id) : null,
    }
  );
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Course not found.');
  }

  const updated = await query(
    `SELECT c.course_id, c.course_code, c.course_name, c.credits, c.dept_id, d.dept_name, c.faculty_id, f.name AS faculty_name
     FROM courses c
     LEFT JOIN departments d ON d.dept_id = c.dept_id
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     WHERE c.course_id = :id`,
    { id: courseId }
  );
  res.json(updated.rows[0]);
});

exports.assignFaculty = asyncHandler(async (req, res) => {
  const courseId = Number(req.params.id);
  const { faculty_id } = req.body;

  const result = await query(
    `UPDATE courses SET faculty_id = :faculty_id WHERE course_id = :course_id`,
    {
      course_id: courseId,
      faculty_id: faculty_id ? Number(faculty_id) : null,
    }
  );
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Course not found.');
  }

  const updated = await query(
    `SELECT c.course_id, c.course_code, c.course_name, c.credits, c.dept_id, d.dept_name, c.faculty_id, f.name AS faculty_name
     FROM courses c
     LEFT JOIN departments d ON d.dept_id = c.dept_id
     LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
     WHERE c.course_id = :id`,
    { id: courseId }
  );
  res.json(updated.rows[0]);
});

exports.deleteCourse = asyncHandler(async (req, res) => {
  const courseId = Number(req.params.id);
  const result = await query(`DELETE FROM courses WHERE course_id = :course_id`, {
    course_id: courseId,
  });
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Course not found.');
  }
  res.json({ deleted: true, course_id: courseId });
});
