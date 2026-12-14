const { query, withTransaction } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { isValidDateYYYYMMDD, requirePositiveInt } = require('../utils/validation');

const VALID_CATEGORIES = ['Book', 'Journal', 'Lab Kit', 'Equipment'];
const VALID_LOAN_STATUSES = ['Borrowed', 'Returned', 'Overdue'];

function defaultDueDateStr(days = 14) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

exports.listResources = asyncHandler(async (req, res) => {
  const { search, category, available_only } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 10);
  const conditions = [];
  const params = [];

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(code) LIKE $${params.length} OR LOWER(title) LIKE $${params.length} OR LOWER(author_or_vendor) LIKE $${params.length})`
    );
  }
  if (category && VALID_CATEGORIES.includes(category)) {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }
  if (available_only === 'true') {
    conditions.push('available_copies > 0');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM library_resources ${whereClause}`, params);

  params.push(limit, offset);
  const result = await query(
    `SELECT *
     FROM library_resources
     ${whereClause}
     ORDER BY title ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.createResource = asyncHandler(async (req, res) => {
  const { code, title, author_or_vendor, category = 'Book', location_shelf, total_copies = 1 } = req.body;
  if (!code?.trim() || !title?.trim() || !author_or_vendor?.trim()) {
    throw httpError(400, 'Resource code, title, and author/vendor are required.');
  }
  if (!VALID_CATEGORIES.includes(category)) {
    throw httpError(400, `Category must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }
  const copies = Number(total_copies);
  if (!Number.isInteger(copies) || copies < 0) {
    throw httpError(400, 'total_copies must be a non-negative integer.');
  }

  const resCreate = await query(
    `INSERT INTO library_resources (code, title, author_or_vendor, category, location_shelf, total_copies, available_copies)
     VALUES ($1, $2, $3, $4, $5, $6, $6)
     RETURNING *`,
    [
      code.trim().toUpperCase(),
      title.trim(),
      author_or_vendor.trim(),
      category,
      location_shelf ? location_shelf.trim() : null,
      copies,
    ]
  );
  res.status(201).json(resCreate.rows[0]);
});

exports.updateResource = asyncHandler(async (req, res) => {
  const resourceId = requirePositiveInt(req.params.id, 'Resource ID');
  const { code, title, author_or_vendor, category = 'Book', location_shelf, total_copies } = req.body;
  if (!code?.trim() || !title?.trim() || !author_or_vendor?.trim()) {
    throw httpError(400, 'Resource code, title, and author/vendor are required.');
  }
  if (!VALID_CATEGORIES.includes(category)) {
    throw httpError(400, `Category must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }

  const existing = await query('SELECT total_copies, available_copies FROM library_resources WHERE resource_id = $1', [resourceId]);
  if (existing.rows.length === 0) {
    throw httpError(404, 'Library resource not found.');
  }

  const borrowedCount = existing.rows[0].total_copies - existing.rows[0].available_copies;
  const newTotal = total_copies !== undefined ? Number(total_copies) : existing.rows[0].total_copies;
  if (!Number.isInteger(newTotal) || newTotal < borrowedCount) {
    throw httpError(400, `total_copies cannot be less than currently borrowed copies (${borrowedCount}).`);
  }
  const newAvailable = newTotal - borrowedCount;

  const updated = await query(
    `UPDATE library_resources
     SET code = $1, title = $2, author_or_vendor = $3, category = $4, location_shelf = $5, total_copies = $6, available_copies = $7
     WHERE resource_id = $8
     RETURNING *`,
    [
      code.trim().toUpperCase(),
      title.trim(),
      author_or_vendor.trim(),
      category,
      location_shelf ? location_shelf.trim() : null,
      newTotal,
      newAvailable,
      resourceId,
    ]
  );
  res.json(updated.rows[0]);
});

exports.deleteResource = asyncHandler(async (req, res) => {
  const resourceId = requirePositiveInt(req.params.id, 'Resource ID');
  const result = await query('DELETE FROM library_resources WHERE resource_id = $1', [resourceId]);
  if (result.rowCount === 0) {
    throw httpError(404, 'Library resource not found.');
  }
  res.json({ deleted: true, resource_id: resourceId });
});

// ==========================================
// RESOURCE LOANS (ISSUE / RETURN)
// ==========================================
exports.listLoans = asyncHandler(async (req, res) => {
  const { status, search, mine } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 10);
  const conditions = [];
  const params = [];

  if (req.user.role === 'student' || mine === 'true') {
    params.push(req.user.user_id);
    conditions.push(`l.borrower_user_id = $${params.length}`);
  }
  if (status && VALID_LOAN_STATUSES.includes(status)) {
    params.push(status);
    conditions.push(`l.status = $${params.length}`);
  }
  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(lr.title) LIKE $${params.length} OR LOWER(lr.code) LIKE $${params.length} OR LOWER(u.full_name) LIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM resource_loans l
     JOIN library_resources lr ON lr.resource_id = l.resource_id
     JOIN users u ON u.user_id = l.borrower_user_id
     ${whereClause}`,
    params
  );

  params.push(limit, offset);
  const result = await query(
    `SELECT
       l.loan_id,
       l.resource_id,
       lr.code AS resource_code,
       lr.title AS resource_title,
       lr.category AS resource_category,
       l.borrower_user_id,
       u.full_name AS borrower_name,
       u.email AS borrower_email,
       u.role AS borrower_role,
       TO_CHAR(l.issued_at, 'YYYY-MM-DD') AS issued_date,
       TO_CHAR(l.due_date, 'YYYY-MM-DD') AS due_date,
       TO_CHAR(l.returned_at, 'YYYY-MM-DD') AS returned_date,
       l.status
     FROM resource_loans l
     JOIN library_resources lr ON lr.resource_id = l.resource_id
     JOIN users u ON u.user_id = l.borrower_user_id
     ${whereClause}
     ORDER BY
       CASE l.status WHEN 'Borrowed' THEN 1 WHEN 'Overdue' THEN 2 ELSE 3 END,
       l.due_date ASC,
       l.loan_id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.issueLoan = asyncHandler(async (req, res) => {
  const { resource_id, borrower_user_id, due_date } = req.body;
  if (!resource_id) {
    throw httpError(400, 'resource_id is required.');
  }

  const targetBorrowerId =
    req.user.role === 'student'
      ? req.user.user_id
      : Number(borrower_user_id || req.user.user_id);

  const dueStr = due_date && isValidDateYYYYMMDD(due_date) ? due_date.trim() : defaultDueDateStr(14);

  const createdLoan = await withTransaction(async (tx) => {
    const resItem = await tx.query(
      'SELECT resource_id, title, available_copies FROM library_resources WHERE resource_id = $1 FOR UPDATE',
      [Number(resource_id)]
    );
    if (resItem.rows.length === 0) {
      throw httpError(404, 'Library resource not found.');
    }
    if (resItem.rows[0].available_copies <= 0) {
      throw httpError(409, `"${resItem.rows[0].title}" has no available copies left.`);
    }

    const userCheck = await tx.query('SELECT user_id FROM users WHERE user_id = $1', [targetBorrowerId]);
    if (userCheck.rows.length === 0) {
      throw httpError(404, 'Borrower user account not found.');
    }

    await tx.query(
      'UPDATE library_resources SET available_copies = available_copies - 1 WHERE resource_id = $1',
      [Number(resource_id)]
    );

    const loanRes = await tx.query(
      `INSERT INTO resource_loans (resource_id, borrower_user_id, issued_by_user_id, due_date, status)
       VALUES ($1, $2, $3, $4::date, 'Borrowed')
       RETURNING loan_id, resource_id, borrower_user_id, TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date, status`,
      [Number(resource_id), targetBorrowerId, req.user.user_id, dueStr]
    );
    return loanRes.rows[0];
  });

  res.status(201).json(createdLoan);
});

exports.returnLoan = asyncHandler(async (req, res) => {
  const loanId = requirePositiveInt(req.params.id, 'Loan ID');

  const updated = await withTransaction(async (tx) => {
    const loanRes = await tx.query(
      'SELECT loan_id, resource_id, borrower_user_id, status FROM resource_loans WHERE loan_id = $1 FOR UPDATE',
      [loanId]
    );
    if (loanRes.rows.length === 0) {
      throw httpError(404, 'Loan record not found.');
    }
    const loan = loanRes.rows[0];

    if (req.user.role === 'student' && loan.borrower_user_id !== req.user.user_id) {
      throw httpError(403, 'You can only return your own borrowed items.');
    }
    if (loan.status === 'Returned') {
      throw httpError(400, 'This resource has already been returned.');
    }

    await tx.query(
      `UPDATE resource_loans
       SET status = 'Returned', returned_at = CURRENT_TIMESTAMP
       WHERE loan_id = $1`,
      [loanId]
    );
    await tx.query(
      `UPDATE library_resources
       SET available_copies = LEAST(total_copies, available_copies + 1)
       WHERE resource_id = $1`,
      [loan.resource_id]
    );

    return { loan_id: loanId, status: 'Returned' };
  });

  res.json(updated);
});
