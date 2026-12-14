const { query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { isValidDateYYYYMMDD, requirePositiveInt } = require('../utils/validation');

const VALID_CATEGORIES = ['Academic', 'Exam', 'Event', 'Urgent', 'General'];
const VALID_TARGETS = ['all', 'student', 'teacher'];

exports.listNotices = asyncHandler(async (req, res) => {
  const { search, category, target_role, pinned_only } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 10);
  const conditions = [];
  const params = [];

  if (req.user.role === 'student') {
    conditions.push(`n.target_role IN ('all', 'student')`);
  } else if (req.user.role === 'teacher') {
    conditions.push(`n.target_role IN ('all', 'teacher')`);
  } else if (target_role && VALID_TARGETS.includes(target_role)) {
    params.push(target_role);
    conditions.push(`n.target_role = $${params.length}`);
  }

  if (category && VALID_CATEGORIES.includes(category)) {
    params.push(category);
    conditions.push(`n.category = $${params.length}`);
  }
  if (pinned_only === 'true') {
    conditions.push('n.is_pinned = TRUE');
  }
  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(n.title) LIKE $${params.length} OR LOWER(n.content) LIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM notices n ${whereClause}`, params);

  params.push(limit, offset);
  const result = await query(
    `SELECT
       n.notice_id,
       n.title,
       n.content,
       n.category,
       n.target_role,
       n.is_pinned,
       n.author_user_id,
       COALESCE(u.full_name, 'Campus Admin') AS author_name,
       TO_CHAR(n.expires_at, 'YYYY-MM-DD') AS expires_at,
       TO_CHAR(n.created_at, 'YYYY-MM-DD HH24:MI') AS created_at_fmt,
       n.created_at
     FROM notices n
     LEFT JOIN users u ON u.user_id = n.author_user_id
     ${whereClause}
     ORDER BY n.is_pinned DESC, n.created_at DESC, n.notice_id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.createNotice = asyncHandler(async (req, res) => {
  const { title, content, category = 'General', target_role = 'all', is_pinned = false, expires_at } = req.body;
  if (!title?.trim() || !content?.trim()) {
    throw httpError(400, 'Notice title and content are required.');
  }
  if (!VALID_CATEGORIES.includes(category)) {
    throw httpError(400, `Category must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }
  if (!VALID_TARGETS.includes(target_role)) {
    throw httpError(400, `Target role must be one of: ${VALID_TARGETS.join(', ')}`);
  }
  if (expires_at && !isValidDateYYYYMMDD(expires_at)) {
    throw httpError(400, 'expires_at must be a valid YYYY-MM-DD date.');
  }

  const insertRes = await query(
    `INSERT INTO notices (title, content, category, target_role, is_pinned, author_user_id, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING notice_id`,
    [
      title.trim(),
      content.trim(),
      category,
      target_role,
      Boolean(is_pinned),
      req.user.user_id,
      expires_at ? expires_at.trim() : null,
    ]
  );

  const created = await query(
    `SELECT n.*, COALESCE(u.full_name, 'Campus Admin') AS author_name, TO_CHAR(n.expires_at, 'YYYY-MM-DD') AS expires_at
     FROM notices n
     LEFT JOIN users u ON u.user_id = n.author_user_id
     WHERE n.notice_id = $1`,
    [insertRes.rows[0].notice_id]
  );
  res.status(201).json(created.rows[0]);
});

exports.updateNotice = asyncHandler(async (req, res) => {
  const noticeId = requirePositiveInt(req.params.id, 'Notice ID');
  const { title, content, category = 'General', target_role = 'all', is_pinned = false, expires_at } = req.body;
  if (!title?.trim() || !content?.trim()) {
    throw httpError(400, 'Notice title and content are required.');
  }
  if (!VALID_CATEGORIES.includes(category) || !VALID_TARGETS.includes(target_role)) {
    throw httpError(400, 'Invalid category or target_role.');
  }

  const result = await query(
    `UPDATE notices
     SET title = $1, content = $2, category = $3, target_role = $4, is_pinned = $5, expires_at = $6
     WHERE notice_id = $7
     RETURNING *`,
    [
      title.trim(),
      content.trim(),
      category,
      target_role,
      Boolean(is_pinned),
      expires_at ? expires_at.trim() : null,
      noticeId,
    ]
  );
  if (result.rows.length === 0) {
    throw httpError(404, 'Notice not found.');
  }
  res.json(result.rows[0]);
});

exports.togglePinNotice = asyncHandler(async (req, res) => {
  const noticeId = requirePositiveInt(req.params.id, 'Notice ID');
  const result = await query(
    `UPDATE notices SET is_pinned = NOT is_pinned WHERE notice_id = $1 RETURNING notice_id, is_pinned`,
    [noticeId]
  );
  if (result.rows.length === 0) {
    throw httpError(404, 'Notice not found.');
  }
  res.json(result.rows[0]);
});

exports.deleteNotice = asyncHandler(async (req, res) => {
  const noticeId = requirePositiveInt(req.params.id, 'Notice ID');
  const result = await query('DELETE FROM notices WHERE notice_id = $1', [noticeId]);
  if (result.rowCount === 0) {
    throw httpError(404, 'Notice not found.');
  }
  res.json({ deleted: true, notice_id: noticeId });
});
