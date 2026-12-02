const { oracledb, query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');

exports.listFaculty = asyncHandler(async (req, res) => {
  const { search, dept_id } = req.query;
  const conditions = [];
  const binds = {};

  if (search && search.trim()) {
    conditions.push(
      `(LOWER(f.name) LIKE :q OR LOWER(f.email) LIKE :q OR LOWER(NVL(f.designation, '')) LIKE :q)`
    );
    binds.q = `%${search.trim().toLowerCase()}%`;
  }
  if (dept_id) {
    conditions.push(`f.dept_id = :dept_id`);
    binds.dept_id = Number(dept_id);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `SELECT
       f.faculty_id,
       f.name,
       f.email,
       f.designation,
       f.dept_id,
       d.dept_name,
       COUNT(DISTINCT c.course_id) AS assigned_courses
     FROM faculty f
     LEFT JOIN departments d ON d.dept_id = f.dept_id
     LEFT JOIN courses c ON c.faculty_id = f.faculty_id
     ${whereClause}
     GROUP BY f.faculty_id, f.name, f.email, f.designation, f.dept_id, d.dept_name
     ORDER BY f.faculty_id DESC`,
    binds
  );

  res.json(result.rows);
});

exports.createFaculty = asyncHandler(async (req, res) => {
  const { name, email, designation, dept_id } = req.body;
  if (!name?.trim() || !email?.trim()) {
    throw httpError(400, 'Faculty name and email are required.');
  }

  const result = await query(
    `INSERT INTO faculty (name, email, designation, dept_id)
     VALUES (:name, :email, :designation, :dept_id)
     RETURNING faculty_id INTO :id`,
    {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      designation: designation ? designation.trim() : null,
      dept_id: dept_id ? Number(dept_id) : null,
      id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );

  const created = await query(
    `SELECT f.faculty_id, f.name, f.email, f.designation, f.dept_id, d.dept_name
     FROM faculty f
     LEFT JOIN departments d ON d.dept_id = f.dept_id
     WHERE f.faculty_id = :id`,
    { id: result.outBinds.id[0] }
  );
  res.status(201).json(created.rows[0]);
});

exports.updateFaculty = asyncHandler(async (req, res) => {
  const facultyId = Number(req.params.id);
  const { name, email, designation, dept_id } = req.body;
  if (!name?.trim() || !email?.trim()) {
    throw httpError(400, 'Faculty name and email are required.');
  }

  const result = await query(
    `UPDATE faculty
     SET name = :name,
         email = :email,
         designation = :designation,
         dept_id = :dept_id
     WHERE faculty_id = :faculty_id`,
    {
      faculty_id: facultyId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      designation: designation ? designation.trim() : null,
      dept_id: dept_id ? Number(dept_id) : null,
    }
  );
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Faculty member not found.');
  }

  const updated = await query(
    `SELECT f.faculty_id, f.name, f.email, f.designation, f.dept_id, d.dept_name
     FROM faculty f
     LEFT JOIN departments d ON d.dept_id = f.dept_id
     WHERE f.faculty_id = :id`,
    { id: facultyId }
  );
  res.json(updated.rows[0]);
});

exports.deleteFaculty = asyncHandler(async (req, res) => {
  const facultyId = Number(req.params.id);
  const result = await query(`DELETE FROM faculty WHERE faculty_id = :faculty_id`, {
    faculty_id: facultyId,
  });
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Faculty member not found.');
  }
  res.json({ deleted: true, faculty_id: facultyId });
});
