const { oracledb, query, withTransaction } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');

const VALID_STATUSES = ['Present', 'Absent', 'Late'];

function resolveDateStr(dateInput) {
  if (dateInput && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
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
  const conditions = [];
  const binds = {};

  if (student_id) {
    conditions.push(`sa.student_id = :student_id`);
    binds.student_id = Number(student_id);
  }
  if (course_id) {
    conditions.push(`sa.course_id = :course_id`);
    binds.course_id = Number(course_id);
  }
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    conditions.push(`TRUNC(sa.attendance_date) = TO_DATE(:att_date, 'YYYY-MM-DD')`);
    binds.att_date = date;
  }
  if (status && VALID_STATUSES.includes(status)) {
    conditions.push(`sa.status = :status`);
    binds.status = status;
  }
  if (search && search.trim()) {
    conditions.push(
      `(LOWER(s.full_name) LIKE :q OR LOWER(s.enrollment_no) LIKE :q OR LOWER(NVL(s.rfid_uid, '')) LIKE :q OR LOWER(c.course_code) LIKE :q)`
    );
    binds.q = `%${search.trim().toLowerCase()}%`;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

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
     ORDER BY sa.attendance_date DESC, sa.scan_time DESC NULLS LAST, sa.attendance_id DESC`,
    binds
  );

  res.json(result.rows);
});

exports.getStudentAttendanceReport = asyncHandler(async (req, res) => {
  const { student_id, course_id, dept_id } = req.query;
  const conditions = [];
  const binds = {};

  if (student_id) {
    conditions.push(`s.student_id = :student_id`);
    binds.student_id = Number(student_id);
  }
  if (dept_id) {
    conditions.push(`s.dept_id = :dept_id`);
    binds.dept_id = Number(dept_id);
  }

  let courseFilterJoin = '';
  if (course_id) {
    courseFilterJoin = `AND sa.course_id = :course_id`;
    binds.course_id = Number(course_id);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `SELECT
       s.student_id,
       s.enrollment_no,
       s.full_name AS student_name,
       s.rfid_uid,
       s.semester,
       d.dept_name,
       COUNT(sa.attendance_id) AS total_sessions,
       NVL(SUM(CASE WHEN sa.status = 'Present' THEN 1 ELSE 0 END), 0) AS present_count,
       NVL(SUM(CASE WHEN sa.status = 'Late' THEN 1 ELSE 0 END), 0) AS late_count,
       NVL(SUM(CASE WHEN sa.status = 'Absent' THEN 1 ELSE 0 END), 0) AS absent_count,
       NVL(
         ROUND(
           SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100 / NULLIF(COUNT(sa.attendance_id), 0),
           1
         ),
         0
       ) AS attendance_pct
     FROM students s
     LEFT JOIN departments d ON d.dept_id = s.dept_id
     LEFT JOIN smart_attendance sa ON sa.student_id = s.student_id ${courseFilterJoin}
     ${whereClause}
     GROUP BY s.student_id, s.enrollment_no, s.full_name, s.rfid_uid, s.semester, d.dept_name
     ORDER BY attendance_pct DESC, s.full_name ASC`,
    binds
  );

  res.json(result.rows);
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
      `SELECT student_id, enrollment_no, full_name, rfid_uid FROM students WHERE student_id = :id`,
      { id: Number(student_id) }
    );
    studentRow = sRes.rows[0];
  } else if (identifier && identifier.trim()) {
    const cleanId = identifier.trim().toUpperCase();
    const sRes = await query(
      `SELECT student_id, enrollment_no, full_name, rfid_uid
       FROM students
       WHERE UPPER(rfid_uid) = :code OR UPPER(enrollment_no) = :code`,
      { code: cleanId }
    );
    studentRow = sRes.rows[0];
  } else {
    throw httpError(400, 'Provide an RFID UID, QR Enrollment No, or Student.');
  }

  if (!studentRow) {
    throw httpError(404, 'No student matches that RFID UID / QR code.');
  }

  const courseCheck = await query(
    `SELECT course_id, course_code, course_name FROM courses WHERE course_id = :course_id`,
    { course_id: Number(course_id) }
  );
  if (courseCheck.rows.length === 0) {
    throw httpError(404, 'Selected course not found.');
  }

  const enrollCheck = await query(
    `SELECT enrollment_id FROM enrollments WHERE student_id = :student_id AND course_id = :course_id`,
    { student_id: studentRow.student_id, course_id: Number(course_id) }
  );

  const dateStr = resolveDateStr(attendance_date);

  const existing = await query(
    `SELECT attendance_id
     FROM smart_attendance
     WHERE student_id = :student_id
       AND course_id = :course_id
       AND TRUNC(attendance_date) = TO_DATE(:att_date, 'YYYY-MM-DD')`,
    {
      student_id: studentRow.student_id,
      course_id: Number(course_id),
      att_date: dateStr,
    }
  );

  let attendanceId;
  let action;

  if (existing.rows.length > 0) {
    attendanceId = existing.rows[0].attendance_id;
    await query(
      `UPDATE smart_attendance
       SET status = :status,
           scan_time = CURRENT_TIMESTAMP
       WHERE attendance_id = :attendance_id`,
      { attendance_id: attendanceId, status }
    );
    action = 'updated';
  } else {
    const insertRes = await query(
      `INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time)
       VALUES (:student_id, :course_id, TO_DATE(:att_date, 'YYYY-MM-DD'), :status, CURRENT_TIMESTAMP)
       RETURNING attendance_id INTO :id`,
      {
        student_id: studentRow.student_id,
        course_id: Number(course_id),
        att_date: dateStr,
        status,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      }
    );
    attendanceId = insertRes.outBinds.id[0];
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
     WHERE sa.attendance_id = :id`,
    { id: attendanceId }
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

  const summary = await withTransaction(async (tx) => {
    let inserted = 0;
    let updated = 0;

    for (const item of records) {
      if (!item.student_id || !VALID_STATUSES.includes(item.status)) {
        throw httpError(400, 'Each record requires student_id and valid status (Present, Absent, Late).');
      }

      const existing = await tx.execute(
        `SELECT attendance_id
         FROM smart_attendance
         WHERE student_id = :student_id
           AND course_id = :course_id
           AND TRUNC(attendance_date) = TO_DATE(:att_date, 'YYYY-MM-DD')`,
        {
          student_id: Number(item.student_id),
          course_id: Number(course_id),
          att_date: dateStr,
        }
      );

      if (existing.rows.length > 0) {
        await tx.execute(
          `UPDATE smart_attendance
           SET status = :status, scan_time = CURRENT_TIMESTAMP
           WHERE attendance_id = :id`,
          { id: existing.rows[0].attendance_id, status: item.status }
        );
        updated += 1;
      } else {
        await tx.execute(
          `INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time)
           VALUES (:student_id, :course_id, TO_DATE(:att_date, 'YYYY-MM-DD'), :status, CURRENT_TIMESTAMP)`,
          {
            student_id: Number(item.student_id),
            course_id: Number(course_id),
            att_date: dateStr,
            status: item.status,
          }
        );
        inserted += 1;
      }
    }

    return { inserted, updated, total: records.length, attendance_date: dateStr };
  });

  res.json(summary);
});

exports.deleteAttendance = asyncHandler(async (req, res) => {
  const attendanceId = Number(req.params.id);
  const result = await query(
    `DELETE FROM smart_attendance WHERE attendance_id = :attendance_id`,
    { attendance_id: attendanceId }
  );
  if (result.rowsAffected === 0) {
    throw httpError(404, 'Attendance record not found.');
  }
  res.json({ deleted: true, attendance_id: attendanceId });
});
