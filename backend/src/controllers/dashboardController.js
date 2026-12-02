const { query } = require('../config/db');
const { asyncHandler } = require('../utils/asyncHandler');

exports.getDashboardOverview = asyncHandler(async (req, res) => {
  const [
    countsRes,
    todayAttRes,
    deptDistRes,
    attTrendRes,
    courseAttRes,
    recentScansRes,
  ] = await Promise.all([
    query(`
      SELECT
        (SELECT COUNT(*) FROM students) AS total_students,
        (SELECT COUNT(*) FROM faculty) AS total_faculty,
        (SELECT COUNT(*) FROM courses) AS active_courses,
        (SELECT COUNT(*) FROM departments) AS total_departments,
        (SELECT COUNT(*) FROM enrollments) AS total_enrollments
      FROM DUAL
    `),
    query(`
      SELECT
        COUNT(*) AS total_scans,
        NVL(SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END), 0) AS present_count,
        NVL(SUM(CASE WHEN status = 'Late' THEN 1 ELSE 0 END), 0) AS late_count,
        NVL(SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END), 0) AS absent_count,
        NVL(
          ROUND(
            SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100 / NULLIF(COUNT(*), 0),
            1
          ),
          0
        ) AS attendance_percentage
      FROM smart_attendance
      WHERE TRUNC(attendance_date) = TRUNC(SYSDATE)
    `),
    query(`
      SELECT
        d.dept_id,
        d.dept_name,
        COUNT(DISTINCT s.student_id) AS student_count,
        COUNT(DISTINCT f.faculty_id) AS faculty_count,
        COUNT(DISTINCT c.course_id) AS course_count
      FROM departments d
      LEFT JOIN students s ON s.dept_id = d.dept_id
      LEFT JOIN faculty f ON f.dept_id = d.dept_id
      LEFT JOIN courses c ON c.dept_id = d.dept_id
      GROUP BY d.dept_id, d.dept_name
      ORDER BY student_count DESC, d.dept_name ASC
    `),
    query(`
      SELECT
        TO_CHAR(TRUNC(attendance_date), 'YYYY-MM-DD') AS att_date,
        TO_CHAR(TRUNC(attendance_date), 'DD Mon') AS label,
        COUNT(*) AS total_records,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS present_count,
        SUM(CASE WHEN status = 'Late' THEN 1 ELSE 0 END) AS late_count,
        SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) AS absent_count,
        ROUND(
          SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100 / NULLIF(COUNT(*), 0),
          1
        ) AS attendance_pct
      FROM smart_attendance
      WHERE TRUNC(attendance_date) >= TRUNC(SYSDATE) - 6
      GROUP BY TRUNC(attendance_date)
      ORDER BY TRUNC(attendance_date) ASC
    `),
    query(`
      SELECT
        c.course_code,
        c.course_name,
        COUNT(sa.attendance_id) AS total_scans,
        NVL(
          ROUND(
            SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100 / NULLIF(COUNT(sa.attendance_id), 0),
            1
          ),
          0
        ) AS attendance_pct
      FROM courses c
      LEFT JOIN smart_attendance sa ON sa.course_id = c.course_id
      GROUP BY c.course_id, c.course_code, c.course_name
      ORDER BY attendance_pct DESC, c.course_code ASC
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
      ORDER BY sa.scan_time DESC NULLS LAST, sa.attendance_id DESC
      FETCH FIRST 8 ROWS ONLY
    `),
  ]);

  const counts = countsRes.rows[0] || {};
  const today = todayAttRes.rows[0] || {};

  res.json({
    summary: {
      totalStudents: counts.total_students || 0,
      totalFaculty: counts.total_faculty || 0,
      activeCourses: counts.active_courses || 0,
      totalDepartments: counts.total_departments || 0,
      totalEnrollments: counts.total_enrollments || 0,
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
    recentScans: recentScansRes.rows,
  });
});
