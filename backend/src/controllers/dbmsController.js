const { query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');

const RELATIONAL_PRESETS = [
  {
    key: 'student_course_attendance',
    title: 'Student + Department + Course + Attendance %',
    description:
      '6-table relational JOIN across students, departments, enrollments, courses, faculty, and smart_attendance with per-subject attendance percentage.',
    sql: `SELECT
  s.enrollment_no,
  s.full_name AS student_name,
  s.semester,
  d.dept_name AS department,
  c.course_code,
  c.course_name,
  COALESCE(f.name, 'Unassigned') AS faculty_name,
  e.grade,
  COUNT(sa.attendance_id)::int AS total_classes,
  COALESCE(SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END), 0)::int AS attended_classes,
  COALESCE(
    ROUND(
      SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(sa.attendance_id), 0),
      1
    ),
    0
  )::float AS attendance_pct
FROM enrollments e
JOIN students s ON s.student_id = e.student_id
LEFT JOIN departments d ON d.dept_id = s.dept_id
JOIN courses c ON c.course_id = e.course_id
LEFT JOIN faculty f ON f.faculty_id = c.faculty_id
LEFT JOIN smart_attendance sa ON sa.student_id = e.student_id AND sa.course_id = e.course_id
GROUP BY
  s.enrollment_no,
  s.full_name,
  s.semester,
  d.dept_name,
  c.course_code,
  c.course_name,
  f.name,
  e.grade
ORDER BY s.enrollment_no ASC, c.course_code ASC`,
  },
  {
    key: 'department_analytics',
    title: 'Department Academic & Attendance Rollup',
    description:
      'Aggregates students, faculty, courses, and average attendance rate grouped by academic department.',
    sql: `SELECT
  d.dept_id,
  d.dept_code,
  d.dept_name,
  d.hod_name,
  COUNT(DISTINCT s.student_id)::int AS total_students,
  COUNT(DISTINCT f.faculty_id)::int AS total_faculty,
  COUNT(DISTINCT c.course_id)::int AS total_courses,
  COUNT(sa.attendance_id)::int AS total_scans,
  COALESCE(
    ROUND(
      SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(sa.attendance_id), 0),
      1
    ),
    0
  )::float AS avg_attendance_pct
FROM departments d
LEFT JOIN students s ON s.dept_id = d.dept_id
LEFT JOIN faculty f ON f.dept_id = d.dept_id
LEFT JOIN courses c ON c.dept_id = d.dept_id
LEFT JOIN smart_attendance sa ON sa.course_id = c.course_id
GROUP BY d.dept_id, d.dept_code, d.dept_name, d.hod_name
ORDER BY total_students DESC, d.dept_name ASC`,
  },
  {
    key: 'low_attendance_alert',
    title: 'Students Below 75% Attendance (HAVING Filter)',
    description:
      'Demonstrates GROUP BY + HAVING clause to flag students whose cumulative attendance is under 75%.',
    sql: `SELECT
  s.enrollment_no,
  s.full_name AS student_name,
  d.dept_name,
  s.rfid_uid,
  COUNT(sa.attendance_id)::int AS total_sessions,
  SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END)::int AS attended,
  ROUND(
    SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / COUNT(sa.attendance_id),
    1
  )::float AS attendance_pct
FROM students s
LEFT JOIN departments d ON d.dept_id = s.dept_id
JOIN smart_attendance sa ON sa.student_id = s.student_id
GROUP BY s.enrollment_no, s.full_name, d.dept_name, s.rfid_uid
HAVING (SUM(CASE WHEN sa.status IN ('Present', 'Late') THEN 1 ELSE 0 END) * 100.0 / COUNT(sa.attendance_id)) < 75
ORDER BY attendance_pct ASC`,
  },
];

const FORBIDDEN_SQL_PATTERN =
  /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE|MERGE|GRANT|REVOKE|EXECUTE|EXEC|CALL|BEGIN|DECLARE|COPY)\b/i;

function validateReadOnlySql(rawSql) {
  if (!rawSql || !rawSql.trim()) {
    throw httpError(400, 'SQL query cannot be empty.');
  }

  const withoutComments = rawSql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--.*$/gm, ' ')
    .trim()
    .replace(/;+\s*$/, '');

  if (!withoutComments) {
    throw httpError(400, 'SQL query cannot be empty.');
  }
  if (withoutComments.includes(';')) {
    throw httpError(400, 'Multiple SQL statements are not permitted in the read-only SQL Runner.');
  }
  if (!/^(SELECT|WITH)\b/i.test(withoutComments)) {
    throw httpError(400, 'Only read-only SELECT or WITH queries are permitted.');
  }
  if (FORBIDDEN_SQL_PATTERN.test(withoutComments)) {
    throw httpError(400, 'Write/DDL/DML keywords are blocked in the read-only SQL Runner.');
  }

  return withoutComments;
}

exports.listPresets = asyncHandler(async (_req, res) => {
  res.json(RELATIONAL_PRESETS);
});

exports.runPreset = asyncHandler(async (req, res) => {
  const key = req.params.key || 'student_course_attendance';
  const preset = RELATIONAL_PRESETS.find((p) => p.key === key);
  if (!preset) {
    throw httpError(404, `Relational view preset '${key}' not found.`);
  }

  const result = await query(preset.sql);
  res.json({
    preset,
    columns: result.fields.map((c) => c.name),
    rows: result.rows,
    rowCount: result.rows.length,
    executionTimeMs: result.executionTimeMs,
  });
});

exports.executeCustomSelect = asyncHandler(async (req, res) => {
  const cleanSql = validateReadOnlySql(req.body.sql);
  const limitedSql = /\bLIMIT\b/i.test(cleanSql) ? cleanSql : `${cleanSql} LIMIT 200`;
  const result = await query(limitedSql);

  res.json({
    sql: cleanSql,
    columns: result.fields.map((c) => c.name),
    rows: result.rows,
    rowCount: result.rows.length,
    executionTimeMs: result.executionTimeMs,
    truncated: result.rows.length >= 200,
  });
});

exports.getSchemaSummary = asyncHandler(async (_req, res) => {
  const tables = [
    'departments',
    'faculty',
    'students',
    'users',
    'courses',
    'enrollments',
    'smart_attendance',
    'rooms',
    'timetable_slots',
    'room_bookings',
    'notices',
    'library_resources',
    'resource_loans',
  ];

  const counts = await Promise.all(
    tables.map(async (tbl) => {
      const r = await query(`SELECT COUNT(*)::int AS row_count FROM ${tbl}`);
      return { table_name: tbl.toUpperCase(), row_count: r.rows[0].row_count };
    })
  );

  res.json({ tables: counts });
});
