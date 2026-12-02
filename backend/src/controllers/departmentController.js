const { oracledb, query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');

exports.listDepartments = asyncHandler(async (req, res) => {
  const result = await query(`
    SELECT
      d.dept_id,
      d.dept_name,
      d.hod_name,
      COUNT(DISTINCT s.student_id) AS student_count,
      COUNT(DISTINCT f.faculty_id) AS faculty_count,
      COUNT(DISTINCT c.course_id) AS course_count
    FROM departments d
    LEFT JOIN students s ON s.dept_id = d.dept_id
    LEFT JOIN faculty f ON f.dept_id = d.dept_id
    LEFT JOIN courses c ON c.dept_id = d.dept_id
    GROUP BY d.dept_id, d.dept_name, d.hod_name
    ORDER BY d.dept_id ASC
  `);
  res.json(result.rows);
});

exports.createDepartment = asyncHandler(async (req, res) => {
  const { dept_name, hod_name } = req.body;
  if (!dept_name || !dept_name.trim()) {
    throw httpError(400, 'Department name is required.');
  }

  const result = await query(
    `INSERT INTO departments (dept_name, hod_name)
     VALUES (:dept_name, :hod_name)
     RETURNING dept_id INTO :id`,
    {
      dept_name: dept_name.trim(),
      hod_name: hod_name ? hod_name.trim() : null,
      id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );

  const created = await query(
    `SELECT dept_id, dept_name, hod_name FROM departments WHERE dept_id = :id`,
    { id: result.outBinds.id[0] }
  );
  res.status(201).json(created.rows[0]);
});

exports.updateDepartment = asyncHandler(async (req, res) => {
  const deptId = Number(req.params.id);
  const { dept_name, hod_name } = req.body;
  if (!dept_name || !dept_name.trim()) {
    throw httpError(400, 'Department name is required.');
  }

  const result = await query(
    `UPDATE departments
     SET dept_name = :dept_name, hod_name = :hod_name
     WHERE dept_id = :dept_id`,
    {
      dept_id: deptId,
      dept_name: dept_name.trim(),
      hod_name: hod_name ? hod_name.trim() : null,
    }
  );
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Department not found.');
  }

  const updated = await query(
    `SELECT dept_id, dept_name, hod_name FROM departments WHERE dept_id = :id`,
    { id: deptId }
  );
  res.json(updated.rows[0]);
});

exports.deleteDepartment = asyncHandler(async (req, res) => {
  const deptId = Number(req.params.id);
  const result = await query(
    `DELETE FROM departments WHERE dept_id = :dept_id`,
    { dept_id: deptId }
  );
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Department not found.');
  }
  res.json({ deleted: true, dept_id: deptId });
});
