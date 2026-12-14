const { query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { isValidEmail, requirePositiveInt } = require('../utils/validation');

exports.listFaculty = asyncHandler(async (req, res) => {
  const { search, dept_id, designation } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 10);
  const conditions = [];
  const params = [];

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(f.name) LIKE $${params.length} OR LOWER(f.email) LIKE $${params.length} OR LOWER(f.employee_code) LIKE $${params.length} OR LOWER(COALESCE(f.designation, '')) LIKE $${params.length})`
    );
  }
  if (dept_id) {
    params.push(Number(dept_id));
    conditions.push(`f.dept_id = $${params.length}`);
  }
  if (designation && designation.trim()) {
    params.push(designation.trim().toLowerCase());
    conditions.push(`LOWER(COALESCE(f.designation, '')) = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM faculty f ${whereClause}`, params);

  params.push(limit, offset);
  const result = await query(
    `SELECT
       f.faculty_id,
       f.employee_code,
       f.name,
       f.email,
       f.phone,
       f.designation,
       f.dept_id,
       d.dept_code,
       d.dept_name,
       f.created_at,
       COUNT(DISTINCT c.course_id)::int AS assigned_courses
     FROM faculty f
     LEFT JOIN departments d ON d.dept_id = f.dept_id
     LEFT JOIN courses c ON c.faculty_id = f.faculty_id
     ${whereClause}
     GROUP BY f.faculty_id, f.employee_code, f.name, f.email, f.phone, f.designation, f.dept_id, d.dept_code, d.dept_name, f.created_at
     ORDER BY f.faculty_id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.createFaculty = asyncHandler(async (req, res) => {
  const { employee_code, name, email, phone, designation, dept_id } = req.body;
  if (!name?.trim() || !isValidEmail(email)) {
    throw httpError(400, 'Teacher name and valid email are required.');
  }
  const empCode =
    employee_code && employee_code.trim()
      ? employee_code.trim().toUpperCase()
      : `FAC-${Date.now().toString().slice(-5)}`;

  const insertRes = await query(
    `INSERT INTO faculty (employee_code, name, email, phone, designation, dept_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING faculty_id`,
    [
      empCode,
      name.trim(),
      email.trim().toLowerCase(),
      phone ? phone.trim() : null,
      designation ? designation.trim() : null,
      dept_id ? Number(dept_id) : null,
    ]
  );

  const created = await query(
    `SELECT f.faculty_id, f.employee_code, f.name, f.email, f.phone, f.designation, f.dept_id, d.dept_code, d.dept_name, f.created_at
     FROM faculty f
     LEFT JOIN departments d ON d.dept_id = f.dept_id
     WHERE f.faculty_id = $1`,
    [insertRes.rows[0].faculty_id]
  );
  res.status(201).json(created.rows[0]);
});

exports.updateFaculty = asyncHandler(async (req, res) => {
  const facultyId = requirePositiveInt(req.params.id, 'Teacher ID');
  const { employee_code, name, email, phone, designation, dept_id } = req.body;
  if (!name?.trim() || !isValidEmail(email)) {
    throw httpError(400, 'Teacher name and valid email are required.');
  }

  const result = await query(
    `UPDATE faculty
     SET employee_code = COALESCE($1, employee_code),
         name = $2,
         email = $3,
         phone = $4,
         designation = $5,
         dept_id = $6
     WHERE faculty_id = $7
     RETURNING faculty_id`,
    [
      employee_code && employee_code.trim() ? employee_code.trim().toUpperCase() : null,
      name.trim(),
      email.trim().toLowerCase(),
      phone ? phone.trim() : null,
      designation ? designation.trim() : null,
      dept_id ? Number(dept_id) : null,
      facultyId,
    ]
  );
  if (result.rows.length === 0) {
    throw httpError(404, 'Teacher not found.');
  }

  const updated = await query(
    `SELECT f.faculty_id, f.employee_code, f.name, f.email, f.phone, f.designation, f.dept_id, d.dept_code, d.dept_name, f.created_at
     FROM faculty f
     LEFT JOIN departments d ON d.dept_id = f.dept_id
     WHERE f.faculty_id = $1`,
    [facultyId]
  );
  res.json(updated.rows[0]);
});

exports.deleteFaculty = asyncHandler(async (req, res) => {
  const facultyId = requirePositiveInt(req.params.id, 'Teacher ID');
  const result = await query('DELETE FROM faculty WHERE faculty_id = $1', [facultyId]);
  if (result.rowCount === 0) {
    throw httpError(404, 'Teacher not found.');
  }
  res.json({ deleted: true, faculty_id: facultyId });
});
