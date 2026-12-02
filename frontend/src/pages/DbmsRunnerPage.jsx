import React, { useEffect, useState, useCallback } from 'react';
import {
  Play,
  Database,
  Table2,
  GitBranch,
  Download,
  Copy,
  Clock,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { api } from '../api/client';

const SAMPLE_QUERIES = [
  {
    label: '5-Table Master Join',
    sql: `SELECT s.enrollment_no, s.full_name, d.dept_name, c.course_code, c.course_name, e.grade,
       NVL(ROUND(SUM(CASE WHEN sa.status IN ('Present','Late') THEN 1 ELSE 0 END) * 100 / NULLIF(COUNT(sa.attendance_id), 0), 1), 0) AS attendance_pct
FROM enrollments e
JOIN students s ON s.student_id = e.student_id
LEFT JOIN departments d ON d.dept_id = s.dept_id
JOIN courses c ON c.course_id = e.course_id
LEFT JOIN smart_attendance sa ON sa.student_id = e.student_id AND sa.course_id = e.course_id
GROUP BY s.enrollment_no, s.full_name, d.dept_name, c.course_code, c.course_name, e.grade
ORDER BY s.enrollment_no, c.course_code`,
  },
  {
    label: 'Oracle Window Rank',
    sql: `SELECT s.full_name, d.dept_name,
       COUNT(sa.attendance_id) AS scans,
       NVL(ROUND(SUM(CASE WHEN sa.status IN ('Present','Late') THEN 1 ELSE 0 END) * 100 / NULLIF(COUNT(sa.attendance_id), 0), 1), 0) AS pct,
       DENSE_RANK() OVER (ORDER BY NVL(SUM(CASE WHEN sa.status IN ('Present','Late') THEN 1 ELSE 0 END) * 100 / NULLIF(COUNT(sa.attendance_id), 0), 0) DESC) AS attendance_rank
FROM students s
LEFT JOIN departments d ON d.dept_id = s.dept_id
LEFT JOIN smart_attendance sa ON sa.student_id = s.student_id
GROUP BY s.full_name, d.dept_name`,
  },
  {
    label: 'LISTAGG Courses per Student',
    sql: `SELECT s.enrollment_no, s.full_name,
       LISTAGG(c.course_code, ', ') WITHIN GROUP (ORDER BY c.course_code) AS enrolled_subjects,
       SUM(c.credits) AS total_credits
FROM students s
JOIN enrollments e ON e.student_id = s.student_id
JOIN courses c ON c.course_id = e.course_id
GROUP BY s.enrollment_no, s.full_name
ORDER BY s.enrollment_no`,
  },
  {
    label: 'Oracle Dictionary Tables',
    sql: `SELECT table_name, num_rows, tablespace_name
FROM user_tables
WHERE table_name IN ('DEPARTMENTS','STUDENTS','FACULTY','COURSES','ENROLLMENTS','SMART_ATTENDANCE')
ORDER BY table_name`,
  },
];

const SCHEMA_DIAGRAM = [
  {
    table: 'DEPARTMENTS',
    pk: 'dept_id (IDENTITY)',
    columns: ['dept_name (UNIQUE, NOT NULL)', 'hod_name'],
    relations: ['Referenced by STUDENTS, FACULTY (ON DELETE SET NULL)', 'Referenced by COURSES (ON DELETE CASCADE)'],
  },
  {
    table: 'STUDENTS',
    pk: 'student_id (IDENTITY)',
    columns: [
      'enrollment_no (UNIQUE, NOT NULL)',
      'full_name (NOT NULL)',
      'email (UNIQUE, NOT NULL)',
      'semester (CHECK 1..8)',
      'dept_id (FK -> departments)',
      'rfid_uid (UNIQUE)',
    ],
    relations: ['1:N with ENROLLMENTS (CASCADE)', '1:N with SMART_ATTENDANCE (CASCADE)'],
  },
  {
    table: 'FACULTY',
    pk: 'faculty_id (IDENTITY)',
    columns: ['name (NOT NULL)', 'email (UNIQUE, NOT NULL)', 'designation', 'dept_id (FK -> departments)'],
    relations: ['1:N with COURSES (ON DELETE SET NULL)'],
  },
  {
    table: 'COURSES',
    pk: 'course_id (IDENTITY)',
    columns: [
      'course_code (UNIQUE, NOT NULL)',
      'course_name (NOT NULL)',
      'credits (NOT NULL)',
      'dept_id (FK -> departments)',
      'faculty_id (FK -> faculty)',
    ],
    relations: ['1:N with ENROLLMENTS (CASCADE)', '1:N with SMART_ATTENDANCE (CASCADE)'],
  },
  {
    table: 'ENROLLMENTS',
    pk: 'enrollment_id (IDENTITY)',
    columns: ['student_id (FK -> students)', 'course_id (FK -> courses)', "grade (DEFAULT 'NA')"],
    relations: ['M:N junction linking STUDENTS and COURSES'],
  },
  {
    table: 'SMART_ATTENDANCE',
    pk: 'attendance_id (IDENTITY)',
    columns: [
      'student_id (FK -> students)',
      'course_id (FK -> courses)',
      'attendance_date (DEFAULT SYSDATE)',
      "status (CHECK 'Present','Absent','Late')",
      'scan_time (TIMESTAMP)',
    ],
    relations: ['Logs RFID/QR events per student & course'],
  },
];

function exportCsv(columns, rows, filename) {
  if (!columns.length) return;
  const escape = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [columns.join(','), ...rows.map((r) => columns.map((c) => escape(r[c])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DbmsRunnerPage({ refreshSignal, notify }) {
  const [view, setView] = useState('joins'); // joins | runner | schema

  // Presets state
  const [presets, setPresets] = useState([]);
  const [activeKey, setActiveKey] = useState('student_course_attendance');
  const [presetResult, setPresetResult] = useState(null);
  const [loadingPreset, setLoadingPreset] = useState(true);
  const [showPresetSql, setShowPresetSql] = useState(true);

  // SQL Runner state
  const [customSql, setCustomSql] = useState(SAMPLE_QUERIES[0].sql);
  const [runnerResult, setRunnerResult] = useState(null);
  const [runnerError, setRunnerError] = useState('');
  const [runningSql, setRunningSql] = useState(false);

  // Schema counts
  const [schemaCounts, setSchemaCounts] = useState([]);

  const loadPresetsAndSchema = useCallback(async () => {
    try {
      const [presetList, schemaRes] = await Promise.all([api.getDbmsPresets(), api.getDbmsSchema()]);
      setPresets(presetList);
      setSchemaCounts(schemaRes.tables || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [notify]);

  const runPreset = useCallback(
    async (key) => {
      setLoadingPreset(true);
      try {
        const res = await api.runDbmsPreset(key);
        setPresetResult(res);
      } catch (err) {
        notify(err.message, 'error');
      } finally {
        setLoadingPreset(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    loadPresetsAndSchema();
  }, [loadPresetsAndSchema, refreshSignal]);

  useEffect(() => {
    runPreset(activeKey);
  }, [activeKey, runPreset, refreshSignal]);

  const executeCustom = async () => {
    setRunningSql(true);
    setRunnerError('');
    try {
      const res = await api.runCustomSql(customSql);
      setRunnerResult(res);
    } catch (err) {
      setRunnerError(err.message);
      setRunnerResult(null);
    } finally {
      setRunningSql(false);
    }
  };

  const renderCell = (col, val) => {
    if (val === null || val === undefined) return <span className="text-slate-400">NULL</span>;
    if (col.includes('pct')) {
      const num = Number(val);
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${
            num >= 75
              ? 'bg-emerald-50 text-emerald-700'
              : num >= 50
              ? 'bg-amber-50 text-amber-700'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          {num}%
        </span>
      );
    }
    if (col === 'grade') {
      return (
        <span className="inline-flex px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-xs font-bold">
          {val}
        </span>
      );
    }
    return String(val);
  };

  return (
    <div className="space-y-6">
      {/* Navigation Tabs */}
      <div className="inline-flex flex-wrap rounded-xl bg-slate-200/70 p-1 gap-1">
        <button
          onClick={() => setView('joins')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            view === 'joins' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <GitBranch className="w-4 h-4" />
          Live Relational Joins
        </button>
        <button
          onClick={() => setView('runner')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            view === 'runner' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Database className="w-4 h-4" />
          SQL Query Runner
        </button>
        <button
          onClick={() => setView('schema')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            view === 'schema' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Table2 className="w-4 h-4" />
          Schema & ER Model (6 Tables)
        </button>
      </div>

      {/* VIEW 1: LIVE RELATIONAL JOINS */}
      {view === 'joins' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {presets.map((p) => {
              const selected = p.key === activeKey;
              return (
                <button
                  key={p.key}
                  onClick={() => setActiveKey(p.key)}
                  className={`text-left rounded-2xl border p-4 transition-all ${
                    selected
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-500/20'
                      : 'bg-white border-slate-200 hover:border-indigo-300 text-slate-900'
                  }`}
                >
                  <div className="text-sm font-bold leading-snug">{p.title}</div>
                  <p className={`text-xs mt-1.5 line-clamp-2 ${selected ? 'text-indigo-100' : 'text-slate-500'}`}>
                    {p.description}
                  </p>
                </button>
              );
            })}
          </div>

          {presetResult && (
            <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{presetResult.preset.title}</h3>
                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {presetResult.executionTimeMs} ms
                    </span>
                    <span>{presetResult.rowCount} rows returned</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowPresetSql((s) => !s)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {showPresetSql ? 'Hide SQL' : 'Show SQL'}
                  </button>
                  <button
                    onClick={() =>
                      exportCsv(presetResult.columns, presetResult.rows, `${activeKey}.csv`)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                </div>
              </div>

              {showPresetSql && (
                <div className="bg-slate-950 text-slate-100 p-4 border-b border-slate-800 relative">
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(presetResult.preset.sql);
                      notify('SQL copied to clipboard.', 'info');
                    }}
                    className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 text-[11px] hover:bg-slate-700"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                  <pre className="text-xs font-mono overflow-x-auto leading-relaxed text-emerald-300 pr-20">
                    {presetResult.preset.sql}
                  </pre>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                    <tr>
                      {presetResult.columns.map((col) => (
                        <th key={col} className="px-5 py-3 font-semibold whitespace-nowrap">
                          {col.replace(/_/g, ' ')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingPreset ? (
                      <tr>
                        <td colSpan={presetResult.columns.length || 1} className="px-6 py-10 text-center text-slate-400">
                          Executing Oracle relational JOIN...
                        </td>
                      </tr>
                    ) : presetResult.rows.length === 0 ? (
                      <tr>
                        <td colSpan={presetResult.columns.length || 1} className="px-6 py-10 text-center text-slate-400">
                          Query returned 0 rows.
                        </td>
                      </tr>
                    ) : (
                      presetResult.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80">
                          {presetResult.columns.map((col) => (
                            <td key={col} className="px-5 py-3 whitespace-nowrap text-slate-700">
                              {renderCell(col, row[col])}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: INTERACTIVE SQL RUNNER */}
      {view === 'runner' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Oracle SQL Query Runner</h3>
                <p className="text-xs text-slate-500">
                  Execute live read-only <code className="font-mono">SELECT</code> or{' '}
                  <code className="font-mono">WITH</code> queries directly against Oracle via{' '}
                  <code className="font-mono">oracledb</code>
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Read-Only Safe Mode
              </span>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 mr-1">Sample Queries:</span>
                {SAMPLE_QUERIES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => setCustomSql(sample.sql)}
                    className="px-3 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>

              <textarea
                rows={7}
                value={customSql}
                onChange={(e) => setCustomSql(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    executeCustom();
                  }
                }}
                spellCheck={false}
                className="w-full rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs p-4 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  Tip: Press <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border text-slate-600">Ctrl</kbd> +{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border text-slate-600">Enter</kbd> to run (max 200 rows)
                </span>
                <button
                  onClick={executeCustom}
                  disabled={runningSql}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shadow-sm"
                >
                  <Play className="w-4 h-4" />
                  {runningSql ? 'Executing...' : 'Run Query'}
                </button>
              </div>
            </div>
          </div>

          {runnerError && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-sm font-mono">{runnerError}</div>
            </div>
          )}

          {runnerResult && (
            <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
              <div className="px-6 py-3.5 border-b border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold text-slate-900">
                  Query Result ({runnerResult.rowCount} rows{runnerResult.truncated ? ', capped at 200' : ''})
                </span>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {runnerResult.executionTimeMs} ms
                  </span>
                  <button
                    onClick={() =>
                      exportCsv(runnerResult.columns, runnerResult.rows, 'oracle-query-result.csv')
                    }
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                    <tr>
                      {runnerResult.columns.map((col) => (
                        <th key={col} className="px-5 py-3 font-semibold whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {runnerResult.rows.length === 0 ? (
                      <tr>
                        <td colSpan={runnerResult.columns.length || 1} className="px-6 py-8 text-center text-slate-400">
                          Query succeeded with 0 rows.
                        </td>
                      </tr>
                    ) : (
                      runnerResult.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70">
                          {runnerResult.columns.map((col) => (
                            <td key={col} className="px-5 py-3 whitespace-nowrap text-slate-700">
                              {renderCell(col, row[col])}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: SCHEMA & ER MODEL */}
      {view === 'schema' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {SCHEMA_DIAGRAM.map((tbl) => {
            const countInfo = schemaCounts.find((c) => c.table_name === tbl.table);
            return (
              <div
                key={tbl.table}
                className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col"
              >
                <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
                  <span className="font-mono text-sm font-bold">{tbl.table}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 font-semibold tabular-nums">
                    {countInfo ? `${countInfo.row_count} rows` : 'Oracle Table'}
                  </span>
                </div>
                <div className="p-5 space-y-4 flex-1 text-xs">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono font-semibold">
                      PK: {tbl.pk}
                    </span>
                  </div>
                  <ul className="space-y-1.5 font-mono text-slate-700">
                    {tbl.columns.map((col) => (
                      <li key={col} className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                        <span>{col}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-3 border-t border-slate-100 space-y-1 text-slate-500">
                    {tbl.relations.map((rel) => (
                      <div key={rel}>• {rel}</div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
