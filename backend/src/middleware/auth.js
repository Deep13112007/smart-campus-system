const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');

function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set (at least 16 characters) in production.');
  }
  return 'smart-campus-dev-jwt-secret-change-in-prod';
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user.user_id,
      email: user.email,
      role: user.role,
      student_id: user.student_id || null,
      faculty_id: user.faculty_id || null,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw httpError(401, 'Authentication required. Please log in.');
  }

  const token = header.slice(7).trim();
  if (!token) {
    throw httpError(401, 'Authentication token missing.');
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch (err) {
    throw httpError(401, 'Invalid or expired session token. Please log in again.');
  }

  const userRes = await query(
    `SELECT user_id, email, full_name, role, student_id, faculty_id, is_active
     FROM users
     WHERE user_id = $1`,
    [payload.sub]
  );

  if (userRes.rows.length === 0 || !userRes.rows[0].is_active) {
    throw httpError(401, 'Account is inactive or no longer exists.');
  }

  req.user = userRes.rows[0];
  next();
});

function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(httpError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        httpError(403, `Access denied. Required role: ${allowedRoles.join(' or ')}.`)
      );
    }
    return next();
  };
}

module.exports = {
  getJwtSecret,
  signToken,
  authenticate,
  authorize,
};
