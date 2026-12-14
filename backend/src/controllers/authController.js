const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');
const { signToken } = require('../middleware/auth');
const { isValidEmail, VALID_ROLES } = require('../utils/validation');
const { parsePagination, paginatedResponse } = require('../utils/pagination');

function sanitizeUser(row) {
  if (!row) return null;
  return {
    user_id: row.user_id,
    email: row.email,
    full_name: row.full_name,
    role: row.role,
    student_id: row.student_id || null,
    faculty_id: row.faculty_id || null,
    is_active: row.is_active !== false,
    created_at: row.created_at,
  };
}

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!isValidEmail(email) || typeof password !== 'string' || !password) {
    throw httpError(400, 'Valid email and password are required.');
  }

  const cleanEmail = email.trim().toLowerCase();
  const resUser = await query(
    `SELECT user_id, email, password_hash, full_name, role, student_id, faculty_id, is_active, created_at
     FROM users
     WHERE LOWER(email) = $1`,
    [cleanEmail]
  );

  if (resUser.rows.length === 0) {
    throw httpError(401, 'Invalid email or password.');
  }

  const user = resUser.rows[0];
  if (!user.is_active) {
    throw httpError(403, 'Account is deactivated. Contact your campus administrator.');
  }

  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) {
    throw httpError(401, 'Invalid email or password.');
  }

  const token = signToken(user);
  res.json({
    token,
    user: sanitizeUser(user),
  });
});

exports.registerStudent = asyncHandler(async (req, res) => {
  const { full_name, email, password, enrollment_no, dept_id, semester = 1 } = req.body;

  if (!full_name?.trim() || !isValidEmail(email) || typeof password !== 'string' || password.length < 6) {
    throw httpError(400, 'Full name, valid email, and password (min 6 characters) are required.');
  }

  const semNum = Number(semester);
  if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
    throw httpError(400, 'Semester must be between 1 and 8.');
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanName = full_name.trim();
  const passwordHash = await bcrypt.hash(password, 10);

  const createdUser = await withTransaction(async (tx) => {
    const existingUser = await tx.query('SELECT user_id FROM users WHERE LOWER(email) = $1', [cleanEmail]);
    if (existingUser.rows.length > 0) {
      throw httpError(409, 'An account with this email already exists.');
    }

    let linkedStudentId = null;
    const existingStudent = await tx.query('SELECT student_id FROM students WHERE LOWER(email) = $1', [cleanEmail]);

    if (existingStudent.rows.length > 0) {
      linkedStudentId = existingStudent.rows[0].student_id;
    } else {
      const code =
        enrollment_no && enrollment_no.trim()
          ? enrollment_no.trim().toUpperCase()
          : `STU${Date.now().toString().slice(-6)}`;
      const stuRes = await tx.query(
        `INSERT INTO students (enrollment_no, full_name, email, semester, dept_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING student_id`,
        [code, cleanName, cleanEmail, semNum, dept_id ? Number(dept_id) : null]
      );
      linkedStudentId = stuRes.rows[0].student_id;
    }

    const userRes = await tx.query(
      `INSERT INTO users (email, password_hash, full_name, role, student_id)
       VALUES ($1, $2, $3, 'student', $4)
       RETURNING user_id, email, full_name, role, student_id, faculty_id, is_active, created_at`,
      [cleanEmail, passwordHash, cleanName, linkedStudentId]
    );
    return userRes.rows[0];
  });

  const token = signToken(createdUser);
  res.status(201).json({
    token,
    user: sanitizeUser(createdUser),
  });
});

exports.getMe = asyncHandler(async (req, res) => {
  const user = req.user;
  let profile = null;

  if (user.student_id) {
    const stuRes = await query(
      `SELECT s.*, d.dept_name, d.dept_code
       FROM students s
       LEFT JOIN departments d ON d.dept_id = s.dept_id
       WHERE s.student_id = $1`,
      [user.student_id]
    );
    profile = stuRes.rows[0] || null;
  } else if (user.faculty_id) {
    const facRes = await query(
      `SELECT f.*, d.dept_name, d.dept_code
       FROM faculty f
       LEFT JOIN departments d ON d.dept_id = f.dept_id
       WHERE f.faculty_id = $1`,
      [user.faculty_id]
    );
    profile = facRes.rows[0] || null;
  }

  res.json({
    user: sanitizeUser(user),
    profile,
  });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body;
  if (typeof current_password !== 'string' || typeof new_password !== 'string' || new_password.length < 6) {
    throw httpError(400, 'Current password and new password (min 6 characters) are required.');
  }

  const userRes = await query('SELECT password_hash FROM users WHERE user_id = $1', [req.user.user_id]);
  const valid = await bcrypt.compare(current_password, userRes.rows[0].password_hash);
  if (!valid) {
    throw httpError(400, 'Current password is incorrect.');
  }

  const nextHash = await bcrypt.hash(new_password, 10);
  await query('UPDATE users SET password_hash = $1 WHERE user_id = $2', [nextHash, req.user.user_id]);
  res.json({ updated: true });
});

exports.listUsers = asyncHandler(async (req, res) => {
  const { search, role } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 20);
  const conditions = [];
  const params = [];

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(`(LOWER(full_name) LIKE $${params.length} OR LOWER(email) LIKE $${params.length})`);
  }
  if (role && VALID_ROLES.includes(role)) {
    params.push(role);
    conditions.push(`role = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM users ${whereClause}`, params);

  params.push(limit, offset);
  const itemsRes = await query(
    `SELECT user_id, email, full_name, role, student_id, faculty_id, is_active, created_at
     FROM users
     ${whereClause}
     ORDER BY user_id ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(itemsRes.rows.map(sanitizeUser), countRes.rows[0].total, page, limit));
});

exports.createUser = asyncHandler(async (req, res) => {
  const { email, password, full_name, role, student_id, faculty_id } = req.body;
  if (!isValidEmail(email) || !full_name?.trim() || typeof password !== 'string' || password.length < 6) {
    throw httpError(400, 'Valid email, full name, and password (min 6 characters) are required.');
  }
  if (!VALID_ROLES.includes(role)) {
    throw httpError(400, 'Role must be admin, teacher, or student.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const resCreate = await query(
    `INSERT INTO users (email, password_hash, full_name, role, student_id, faculty_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING user_id, email, full_name, role, student_id, faculty_id, is_active, created_at`,
    [
      email.trim().toLowerCase(),
      passwordHash,
      full_name.trim(),
      role,
      student_id ? Number(student_id) : null,
      faculty_id ? Number(faculty_id) : null,
    ]
  );

  res.status(201).json(sanitizeUser(resCreate.rows[0]));
});
