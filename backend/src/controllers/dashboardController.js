const { query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');

function localDateOffsetStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

exports.getDashboardOverview = asyncHandler(async (_req, res) => {
  const todayStr = localDateOffsetStr(0);
  const sevenDaysAgoStr = localDateOffsetStr(-6);

  const [
    stuCount,
    facCount,
    courseCount,
    deptCount,
    enrollCount,
    roomCount,
    activeBookingsCount,
    borrowedCount,
    todayAttRes,
    deptDistRes,
    attTrendRes,
    courseAttRes,
    roomUsageRes,
    recentScansRes,
    recentNoticesRes,
  ] = await Promise.all([
    query('SELECT COUNT(*)::int AS cnt FROM students'),
    query('SELECT COUNT(*)::int AS cnt FROM faculty'),
    query('SELECT COUNT(*)::int AS cnt FROM courses'),
    query('SELECT COUNT(*)::int AS cnt FROM departments'),
    query('SELECT COUNT(*)::int AS cnt FROM enrollments'),
    query('SELECT COUNT(*)::int AS cnt FROM rooms WHERE is_active = TRUE'),
    query("SELECT COUNT(*)::int AS cnt FROM room_bookings WHERE status IN ('Approved', 'Pending') AND booking_date >= $1::date", [todayStr]),
    query("SELECT COUNT(*)::int AS cnt FROM resource_loans WHERE status = 'Borrowed'"),
    query(
      `SELECT
         COUNT(*)::int AS total_scans,
         COALESCE(SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END), 0)::int AS present_count,
         COALESCE(SUM(CASE WHEN status = 'Late' THEN 1 ELSE 0 END), 0)::int AS late_count,
         COALESCE(SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END), 0)::int AS absent_count,
         COALESCE(
           ROUND(
             SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0),
             1
           ),
           0
         )::float AS attendance_percentage
       FROM smart_attendance
       WHERE attendance_date = $1::date`,
      [todayStr]
    ),
    query(`
      SELECT
        d.dept_id,
        d.dept_code,
        d.dept_name,
        COUNT(DISTINCT s.student_id)::int AS student_count,
        COUNT(DISTINCT f.faculty_id)::int AS faculty_count,
        COUNT(DISTINCT c.course_id)::int AS course_count,
        COUNT(DISTINCT e.enrollment_id)::int AS enrollment_count
      FROM departments d
      LEFT JOIN students s ON s.dept_id = d.dept_id
      LEFT JOIN faculty f ON f.dept_id = d.dept_id
      LEFT JOIN courses c ON c.dept_id = d.dept_id
      LEFT JOIN enrollments e ON e.course_id = c.course_id
      GROUP BY d.dept_id, d.dept_code, d.dept_name
      ORDER BY student_count DESC, d.dept_name ASC
    `),
    query(
      `SELECT
         TO_CHAR(attendance_date, 'YYYY-MM-DD') AS att_date,
         TO_CHAR(attendance_date, 'DD Mon') AS label,
         COUNT(*)::int AS total_records,
         SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END)::int AS present_count,
         SUM(CASE WHEN status = 'Late' THEN 1 ELSE 0 END)::int AS late_count,
         SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END)::int AS absent_count,
         COALESCE(
           ROUND(
             SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0),
             1
           ),
           0
         )::float AS attendance_pct
       FROM smart_attendance
       WHERE attendance_date >= $1::date
       GROUP BY attendance_date
       ORDER BY attendance_date ASC`,
      [sevenDaysAgoStr]
    ),
    query(`
      SELECT
        c.course_id,
        c.course_code,
        c.course_name,
        COUNT(DISTINCT e.enrollment_id)::int AS enrolled_count,
        COUNT(sa.attendance_id)::int AS total_scans,
        COALESCE(
          ROUND(
            SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(sa.attendance_id), 0),
            1
          ),
          0
        )::float AS attendance_pct
      FROM courses c
      LEFT JOIN enrollments e ON e.course_id = c.course_id
      LEFT JOIN smart_attendance sa ON sa.course_id = c.course_id
      GROUP BY c.course_id, c.course_code, c.course_name
      ORDER BY attendance_pct DESC, c.course_code ASC
    `),
    query(`
      SELECT
        r.room_id,
        r.room_code,
        r.room_name,
        r.room_type,
        r.capacity,
        COUNT(DISTINCT t.timetable_id)::int AS timetable_slots,
        COUNT(DISTINCT CASE WHEN rb.status IN ('Approved', 'Pending') THEN rb.booking_id END)::int AS active_bookings,
        (COUNT(DISTINCT t.timetable_id) + COUNT(DISTINCT CASE WHEN rb.status IN ('Approved', 'Pending') THEN rb.booking_id END))::int AS total_usage
      FROM rooms r
      LEFT JOIN timetable_slots t ON t.room_id = r.room_id
      LEFT JOIN room_bookings rb ON rb.room_id = r.room_id
      GROUP BY r.room_id, r.room_code, r.room_name, r.room_type, r.capacity
      ORDER BY total_usage DESC, r.room_code ASC
    `),
    query(`
      SELECT
        sa.attendance_id,
        s.enrollment_no,
        s.full_name AS student_name,
        s.rfid_uid,
        c.course_code,
        c.course_name,
        sa.status,
        TO_CHAR(sa.attendance_date, 'YYYY-MM-DD') AS attendance_date,
        TO_CHAR(sa.scan_time, 'HH24:MI:SS') AS scan_time_only
      FROM smart_attendance sa
      JOIN students s ON s.student_id = sa.student_id
      JOIN courses c ON c.course_id = sa.course_id
      ORDER BY sa.scan_time DESC, sa.attendance_id DESC
      LIMIT 8
    `),
    query(`
      SELECT notice_id, title, category, target_role, is_pinned, TO_CHAR(created_at, 'YYYY-MM-DD') AS created_date
      FROM notices
      ORDER BY is_pinned DESC, created_at DESC
      LIMIT 4
    `),
  ]);

  const today = todayAttRes.rows[0] || {};

  res.json({
    summary: {
      totalStudents: stuCount.rows[0].cnt,
      totalFaculty: facCount.rows[0].cnt,
      activeCourses: courseCount.rows[0].cnt,
      totalDepartments: deptCount.rows[0].cnt,
      totalEnrollments: enrollCount.rows[0].cnt,
      totalRooms: roomCount.rows[0].cnt,
      activeBookings: activeBookingsCount.rows[0].cnt,
      borrowedResources: borrowedCount.rows[0].cnt,
      todayAttendancePercentage: today.attendance_percentage || 0,
      todayBreakdown: {
        total: today.total_scans || 0,
        present: today.present_count || 0,
        late: today.late_count || 0,
        absent: today.absent_count || 0,
      },
    },
    departmentDistribution: deptDistRes.rows,
    attendanceTrend: attTrendRes.rows,
    courseAttendance: courseAttRes.rows,
    roomUsage: roomUsageRes.rows,
    recentScans: recentScansRes.rows,
    recentNotices: recentNoticesRes.rows,
  });
});

exports.getStudentDashboard = asyncHandler(async (req, res) => {
  const targetStudentId =
    req.user.role === 'student'
      ? req.user.student_id
      : Number(req.query.student_id || req.user.student_id);

  if (!targetStudentId) {
    throw httpError(400, 'No student profile linked to this account.');
  }

  const [studentRes, enrollRes, attSummaryRes, timetableRes, noticesRes, loansRes] =
    await Promise.all([
      query(
        `SELECT s.student_id, s.enrollment_no, s.full_name, s.email, s.semester, s.rfid_uid, d.dept_code, d.dept_name
         FROM students s
         LEFT JOIN departments d ON d.dept_id = s.dept_id
         WHERE s.student_id = $1`,
        [targetStudentId]
      ),
      query(
        `SELECT
           e.enrollment_id,
           e.course_id,
           c.course_code,
           c.course_name,
           c.credits,
           f.name AS faculty_name,
           e.marks,
           e.grade,
           e.grade_points,
           e.remarks,
           COUNT(sa.attendance_id)::int AS total_sessions,
           COALESCE(SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END), 0)::int AS attended_sessions,
           COALESCE(
             ROUND(
               SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(sa.attendance_id), 0),
               1
             ),
             0
           )::float AS course_attendance_pct
         FROM enrollments e
         JOIN courses c ON c.course_id = e.course_id
         LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
         LEFT JOIN smart_attendance sa ON sa.student_id = e.student_id AND sa.course_id = e.course_id
         WHERE e.student_id = $1
         GROUP BY e.enrollment_id, e.course_id, c.course_code, c.course_name, c.credits, f.name, e.marks, e.grade, e.grade_points, e.remarks
         ORDER BY c.course_code ASC`,
        [targetStudentId]
      ),
      query(
        `SELECT
           COUNT(*)::int AS total_sessions,
           COALESCE(SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END), 0)::int AS present_count,
           COALESCE(SUM(CASE WHEN status = 'Late' THEN 1 ELSE 0 END), 0)::int AS late_count,
           COALESCE(SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END), 0)::int AS absent_count,
           COALESCE(
             ROUND(
               SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0),
               1
             ),
             0
           )::float AS attendance_pct
         FROM smart_attendance
         WHERE student_id = $1`,
        [targetStudentId]
      ),
      query(
        `SELECT
           t.timetable_id,
           t.day_of_week,
           t.start_time,
           t.end_time,
           c.course_code,
           c.course_name,
           r.room_code,
           r.room_name,
           f.name AS faculty_name
         FROM enrollments e
         JOIN timetable_slots t ON t.course_id = e.course_id
         JOIN courses c ON c.course_id = t.course_id
         JOIN rooms r ON r.room_id = t.room_id
         LEFT JOIN faculty f ON f.faculty_id = COALESCE(t.faculty_id, c.faculty_id)
         WHERE e.student_id = $1
         ORDER BY
           CASE t.day_of_week
             WHEN 'Mon' THEN 1 WHEN 'Tue' THEN 2 WHEN 'Wed' THEN 3
             WHEN 'Thu' THEN 4 WHEN 'Fri' THEN 5 ELSE 6
           END,
           t.start_time ASC`,
        [targetStudentId]
      ),
      query(
        `SELECT notice_id, title, content, category, target_role, is_pinned, TO_CHAR(created_at, 'YYYY-MM-DD') AS created_date
         FROM notices
         WHERE target_role IN ('all', 'student')
         ORDER BY is_pinned DESC, created_at DESC
         LIMIT 5`
      ),
      query(
        `SELECT
           l.loan_id,
           lr.code,
           lr.title,
           lr.category,
           TO_CHAR(l.due_date, 'YYYY-MM-DD') AS due_date,
           l.status
         FROM resource_loans l
         JOIN library_resources lr ON lr.resource_id = l.resource_id
         WHERE l.borrower_user_id = $1 AND l.status != 'Returned'
         ORDER BY l.due_date ASC`,
        [req.user.user_id]
      ),
    ]);

  if (studentRes.rows.length === 0) {
    throw httpError(404, 'Student profile not found.');
  }

  const enrollments = enrollRes.rows;
  let totalCredits = 0;
  let gradedCredits = 0;
  let weightedPoints = 0;

  for (const e of enrollments) {
    const cr = Number(e.credits || 0);
    totalCredits += cr;
    if (e.grade_points !== null && e.grade_points !== undefined && e.grade !== 'NA') {
      gradedCredits += cr;
      weightedPoints += cr * Number(e.grade_points);
    }
  }

  const cgpa = gradedCredits > 0 ? Number((weightedPoints / gradedCredits).toFixed(2)) : 0;

  res.json({
    student: studentRes.rows[0],
    academics: {
      enrolledCoursesCount: enrollments.length,
      totalCredits,
      gradedCredits,
      cgpa,
    },
    attendance: attSummaryRes.rows[0] || {
      total_sessions: 0,
      present_count: 0,
      late_count: 0,
      absent_count: 0,
      attendance_pct: 0,
    },
    enrollments,
    timetable: timetableRes.rows,
    notices: noticesRes.rows,
    activeLoans: loansRes.rows,
  });
});
