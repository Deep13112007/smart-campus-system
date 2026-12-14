const { query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { requirePositiveInt } = require('../utils/validation');

exports.listDepartments = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 20);
  const conditions = [];
  const params = [];

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(d.dept_name) LIKE $${params.length} OR LOWER(d.dept_code) LIKE $${params.length} OR LOWER(COALESCE(d.hod_name, '')) LIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM departments d ${whereClause}`, params);

  params.push(limit, offset);
  const result = await query(
    `SELECT
       d.dept_id,
       d.dept_code,
       d.dept_name,
       d.hod_name,
       d.created_at,
       COUNT(DISTINCT s.student_id)::int AS student_count,
       COUNT(DISTINCT f.faculty_id)::int AS faculty_count,
       COUNT(DISTINCT c.course_id)::int AS course_count
     FROM departments d
     LEFT JOIN students s ON s.dept_id = d.dept_id
     LEFT JOIN faculty f ON f.dept_id = d.dept_id
     LEFT JOIN courses c ON c.dept_id = d.dept_id
     ${whereClause}
     GROUP BY d.dept_id, d.dept_code, d.dept_name, d.hod_name, d.created_at
     ORDER BY d.dept_id ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.createDepartment = asyncHandler(async (req, res) => {
  const { dept_code, dept_name, hod_name } = req.body;
  if (!dept_code?.trim() || !dept_name?.trim()) {
    throw httpError(400, 'Department code and name are required.');
  }

  const result = await query(
    `INSERT INTO departments (dept_code, dept_name, hod_name)
     VALUES ($1, $2, $3)
     RETURNING dept_id, dept_code, dept_name, hod_name, created_at`,
    [dept_code.trim().toUpperCase(), dept_name.trim(), hod_name ? hod_name.trim() : null]
  );

  res.status(201).json(result.rows[0]);
});

exports.updateDepartment = asyncHandler(async (req, res) => {
  const deptId = requirePositiveInt(req.params.id, 'Department ID');
  const { dept_code, dept_name, hod_name } = req.body;
  if (!dept_code?.trim() || !dept_name?.trim()) {
    throw httpError(400, 'Department code and name are required.');
  }

  const result = await query(
    `UPDATE departments
     SET dept_code = $1, dept_name = $2, hod_name = $3
     WHERE dept_id = $4
     RETURNING dept_id, dept_code, dept_name, hod_name, created_at`,
    [dept_code.trim().toUpperCase(), dept_name.trim(), hod_name ? hod_name.trim() : null, deptId]
  );

  if (result.rows.length === 0) {
    throw httpError(404, 'Department not found.');
  }
  res.json(result.rows[0]);
});

exports.deleteDepartment = asyncHandler(async (req, res) => {
  const deptId = requirePositiveInt(req.params.id, 'Department ID');
  const result = await query('DELETE FROM departments WHERE dept_id = $1', [deptId]);
  if (result.rowCount === 0) {
    throw httpError(404, 'Department not found.');
  }
  res.json({ deleted: true, dept_id: deptId });
});
