const { query, withTransaction } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { isValidDateYYYYMMDD, requirePositiveInt } = require('../utils/validation');

const VALID_STATUSES = ['Present', 'Absent', 'Late'];

function resolveDateStr(dateInput) {
  if (dateInput && isValidDateYYYYMMDD(dateInput)) {
    return dateInput.trim();
  }
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

exports.listAttendance = asyncHandler(async (req, res) => {
  const { student_id, course_id, date, status, search } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 15);
  const conditions = [];
  const params = [];

  if (req.user.role === 'student' && req.user.student_id) {
    params.push(req.user.student_id);
    conditions.push(`sa.student_id = $${params.length}`);
  } else if (student_id) {
    params.push(Number(student_id));
    conditions.push(`sa.student_id = $${params.length}`);
  }

  if (course_id) {
    params.push(Number(course_id));
    conditions.push(`sa.course_id = $${params.length}`);
  }
  if (date && isValidDateYYYYMMDD(date)) {
    params.push(date.trim());
    conditions.push(`sa.attendance_date = $${params.length}::date`);
  }
  if (status && VALID_STATUSES.includes(status)) {
    params.push(status);
    conditions.push(`sa.status = $${params.length}`);
  }
  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(s.full_name) LIKE $${params.length} OR LOWER(s.enrollment_no) LIKE $${params.length} OR LOWER(COALESCE(s.rfid_uid, '')) LIKE $${params.length} OR LOWER(c.course_code) LIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM smart_attendance sa
     JOIN students s ON s.student_id = sa.student_id
     JOIN courses c ON c.course_id = sa.course_id
     ${whereClause}`,
    params
  );

  params.push(limit, offset);
  const result = await query(
    `SELECT
       sa.attendance_id,
       sa.student_id,
       s.enrollment_no,
       s.full_name AS student_name,
       s.rfid_uid,
       d.dept_name,
       sa.course_id,
       c.course_code,
       c.course_name,
       TO_CHAR(sa.attendance_date, 'YYYY-MM-DD') AS attendance_date,
       sa.status,
       TO_CHAR(sa.scan_time, 'YYYY-MM-DD HH24:MI:SS') AS scan_time
     FROM smart_attendance sa
     JOIN students s ON s.student_id = sa.student_id
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     JOIN courses c ON c.course_id = sa.course_id
     ${whereClause}
     ORDER BY sa.attendance_date DESC, sa.scan_time DESC, sa.attendance_id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.getStudentAttendanceReport = asyncHandler(async (req, res) => {
  const { student_id, course_id, dept_id, search, low_only } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 15);
  const conditions = [];
  const params = [];

  if (req.user.role === 'student' && req.user.student_id) {
    params.push(req.user.student_id);
    conditions.push(`s.student_id = $${params.length}`);
  } else if (student_id) {
    params.push(Number(student_id));
    conditions.push(`s.student_id = $${params.length}`);
  }

  if (dept_id) {
    params.push(Number(dept_id));
    conditions.push(`s.dept_id = $${params.length}`);
  }
  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(s.full_name) LIKE $${params.length} OR LOWER(s.enrollment_no) LIKE $${params.length})`
    );
  }

  let courseFilterJoin = '';
  if (course_id) {
    params.push(Number(course_id));
    courseFilterJoin = `AND sa.course_id = $${params.length}`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const havingClause =
    low_only === 'true'
      ? `HAVING COUNT(sa.attendance_id) > 0 AND (SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / COUNT(sa.attendance_id)) < 75`
      : '';

  const fullResult = await query(
    `SELECT
       s.student_id,
       s.enrollment_no,
       s.full_name AS student_name,
       s.rfid_uid,
       s.semester,
       d.dept_name,
       COUNT(sa.attendance_id)::int AS total_sessions,
       COALESCE(SUM(CASE WHEN sa.status = 'Present' THEN 1 ELSE 0 END), 0)::int AS present_count,
       COALESCE(SUM(CASE WHEN sa.status = 'Late' THEN 1 ELSE 0 END), 0)::int AS late_count,
       COALESCE(SUM(CASE WHEN sa.status = 'Absent' THEN 1 ELSE 0 END), 0)::int AS absent_count,
       COALESCE(
         ROUND(
           SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(sa.attendance_id), 0),
           1
         ),
         0
       )::float AS attendance_pct
     FROM students s
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     LEFT JOIN smart_attendance sa ON sa.student_id = s.student_id ${courseFilterJoin}
     ${whereClause}
     GROUP BY s.student_id, s.enrollment_no, s.full_name, s.rfid_uid, s.semester, d.dept_name
     ${havingClause}
     ORDER BY attendance_pct DESC, s.full_name ASC`,
    params
  );

  const total = fullResult.rows.length;
  const pagedItems = fullResult.rows.slice(offset, offset + limit);
  res.json(paginatedResponse(pagedItems, total, page, limit));
});

exports.scanAttendance = asyncHandler(async (req, res) => {
  const { student_id, identifier, course_id, attendance_date, status = 'Present' } = req.body;

  if (!course_id) {
    throw httpError(400, 'Course is required for RFID/QR attendance scan.');
  }
  if (!VALID_STATUSES.includes(status)) {
    throw httpError(400, 'Status must be Present, Absent, or Late.');
  }

  let studentRow;
  if (student_id) {
    const sRes = await query(
      'SELECT student_id, enrollment_no, full_name, rfid_uid FROM students WHERE student_id = $1',
      [Number(student_id)]
    );
    studentRow = sRes.rows[0];
  } else if (identifier && identifier.trim()) {
    const cleanId = identifier.trim().toUpperCase();
    const sRes = await query(
      `SELECT student_id, enrollment_no, full_name, rfid_uid
       FROM students
       WHERE UPPER(rfid_uid) = $1 OR UPPER(enrollment_no) = $1`,
      [cleanId]
    );
    studentRow = sRes.rows[0];
  } else {
    throw httpError(400, 'Provide an RFID UID, QR Enrollment No, or Student.');
  }

  if (!studentRow) {
    throw httpError(404, 'No student matches that RFID UID / QR code.');
  }

  const courseCheck = await query(
    'SELECT course_id, course_code, course_name FROM courses WHERE course_id = $1',
    [Number(course_id)]
  );
  if (courseCheck.rows.length === 0) {
    throw httpError(404, 'Selected course not found.');
  }

  const enrollCheck = await query(
    'SELECT enrollment_id FROM enrollments WHERE student_id = $1 AND course_id = $2',
    [studentRow.student_id, Number(course_id)]
  );

  const dateStr = resolveDateStr(attendance_date);
  const existing = await query(
    `SELECT attendance_id
     FROM smart_attendance
     WHERE student_id = $1 AND course_id = $2 AND attendance_date = $3::date`,
    [studentRow.student_id, Number(course_id), dateStr]
  );

  let attendanceId;
  let action;

  if (existing.rows.length > 0) {
    attendanceId = existing.rows[0].attendance_id;
    await query(
      `UPDATE smart_attendance
       SET status = $1, scan_time = CURRENT_TIMESTAMP, marked_by_user_id = $2
       WHERE attendance_id = $3`,
      [status, req.user.user_id, attendanceId]
    );
    action = 'updated';
  } else {
    const insertRes = await query(
      `INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, marked_by_user_id, scan_time)
       VALUES ($1, $2, $3::date, $4, $5, CURRENT_TIMESTAMP)
       RETURNING attendance_id`,
      [studentRow.student_id, Number(course_id), dateStr, status, req.user.user_id]
    );
    attendanceId = insertRes.rows[0].attendance_id;
    action = 'inserted';
  }

  const finalRes = await query(
    `SELECT
       sa.attendance_id,
       sa.student_id,
       s.enrollment_no,
       s.full_name AS student_name,
       s.rfid_uid,
       sa.course_id,
       c.course_code,
       c.course_name,
       TO_CHAR(sa.attendance_date, 'YYYY-MM-DD') AS attendance_date,
       sa.status,
       TO_CHAR(sa.scan_time, 'YYYY-MM-DD HH24:MI:SS') AS scan_time
     FROM smart_attendance sa
     JOIN students s ON s.student_id = sa.student_id
     JOIN courses c ON c.course_id = sa.course_id
     WHERE sa.attendance_id = $1`,
    [attendanceId]
  );

  res.status(action === 'inserted' ? 201 : 200).json({
    action,
    enrolled: enrollCheck.rows.length > 0,
    record: finalRes.rows[0],
  });
});

exports.bulkMarkAttendance = asyncHandler(async (req, res) => {
  const { course_id, attendance_date, records } = req.body;
  if (!course_id || !Array.isArray(records) || records.length === 0) {
    throw httpError(400, 'course_id and a non-empty records array are required.');
  }

  const dateStr = resolveDateStr(attendance_date);
  const courseCheck = await query('SELECT course_id FROM courses WHERE course_id = $1', [Number(course_id)]);
  if (courseCheck.rows.length === 0) {
    throw httpError(404, 'Course not found.');
  }

  const summary = await withTransaction(async (tx) => {
    let inserted = 0;
    let updated = 0;

    for (const item of records) {
      if (!item.student_id || !VALID_STATUSES.includes(item.status)) {
        throw httpError(400, 'Each record requires student_id and valid status (Present, Absent, Late).');
      }

      const existing = await tx.query(
        `SELECT attendance_id
         FROM smart_attendance
         WHERE student_id = $1 AND course_id = $2 AND attendance_date = $3::date`,
        [Number(item.student_id), Number(course_id), dateStr]
      );

      if (existing.rows.length > 0) {
        await tx.query(
          `UPDATE smart_attendance
           SET status = $1, scan_time = CURRENT_TIMESTAMP, marked_by_user_id = $2
           WHERE attendance_id = $3`,
          [item.status, req.user.user_id, existing.rows[0].attendance_id]
        );
        updated += 1;
      } else {
        await tx.query(
          `INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, marked_by_user_id, scan_time)
           VALUES ($1, $2, $3::date, $4, $5, CURRENT_TIMESTAMP)`,
          [Number(item.student_id), Number(course_id), dateStr, item.status, req.user.user_id]
        );
        inserted += 1;
      }
    }

    return { inserted, updated, total: records.length, attendance_date: dateStr };
  });

  res.json(summary);
});

exports.deleteAttendance = asyncHandler(async (req, res) => {
  const attendanceId = requirePositiveInt(req.params.id, 'Attendance ID');
  const result = await query('DELETE FROM smart_attendance WHERE attendance_id = $1', [attendanceId]);
  if (result.rowCount === 0) {
    throw httpError(404, 'Attendance record not found.');
  }
  res.json({ deleted: true, attendance_id: attendanceId });
});
