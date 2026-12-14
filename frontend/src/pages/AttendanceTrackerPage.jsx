import React, { useEffect, useState, useCallback } from 'react';
import { ScanLine, CheckCircle2, Search, Trash2, AlertTriangle } from 'lucide-react';
import { api } from '../api/client';
import Pagination from '../components/Pagination';

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function AttendanceTrackerPage({ user, refreshSignal, notify }) {
  const canMark = user?.role === 'admin' || user?.role === 'teacher';
  const [subTab, setSubTab] = useState(canMark ? 'scan' : 'logs');

  const [courses, setCourses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [students, setStudents] = useState([]);

  // Scanner state
  const [scanCourseId, setScanCourseId] = useState('');
  const [scanDate, setScanDate] = useState(todayStr());
  const [scanStatus, setScanStatus] = useState('Present');
  const [identifier, setIdentifier] = useState('');
  const [scanning, setScanning] = useState(false);

  // Bulk Roll Call
  const [bulkCourseId, setBulkCourseId] = useState('');
  const [bulkDate, setBulkDate] = useState(todayStr());
  const [bulkMap, setBulkMap] = useState({});
  const [savingBulk, setSavingBulk] = useState(false);

  // Logs & Reports
  const [logs, setLogs] = useState([]);
  const [logsPage, setLogsPage] = useState(1);
  const [logsPagination, setLogsPagination] = useState(null);

  const [reports, setReports] = useState([]);
  const [reportPage, setReportPage] = useState(1);
  const [reportPagination, setReportPagination] = useState(null);

  const [search, setSearch] = useState('');
  const [filterCourse, setFilterCourse] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const reqs = [api.getCourses({ limit: 100 }), api.getDepartments({ limit: 100 })];
    if (canMark) reqs.push(api.getStudents({ limit: 100 }));
    Promise.all(reqs)
      .then((res) => {
        const cList = res[0].items || [];
        setCourses(cList);
        setDepartments(res[1].items || []);
        if (cList[0]) {
          setScanCourseId(String(cList[0].course_id));
          setBulkCourseId(String(cList[0].course_id));
        }
        if (res[2]) {
          const sList = res[2].items || [];
          setStudents(sList);
          const initMap = {};
          sList.forEach((s) => {
            initMap[s.student_id] = 'Present';
          });
          setBulkMap(initMap);
        }
      })
      .catch((err) => notify(err.message, 'error'));
  }, [canMark, notify, refreshSignal]);

  const loadTabList = useCallback(async () => {
    if (subTab === 'logs') {
      setLoading(true);
      try {
        const res = await api.getAttendance({
          search,
          course_id: filterCourse,
          status: filterStatus,
          page: logsPage,
          limit: 10,
        });
        setLogs(res.items || []);
        setLogsPagination(res.pagination || null);
      } catch (err) {
        notify(err.message, 'error');
      } finally {
        setLoading(false);
      }
    } else if (subTab === 'report') {
      setLoading(true);
      try {
        const res = await api.getAttendanceReport({
          search,
          course_id: filterCourse,
          dept_id: filterDept,
          low_only: lowOnly ? 'true' : '',
          page: reportPage,
          limit: 10,
        });
        setReports(res.items || []);
        setReportPagination(res.pagination || null);
      } catch (err) {
        notify(err.message, 'error');
      } finally {
        setLoading(false);
      }
    }
  }, [subTab, search, filterCourse, filterStatus, filterDept, lowOnly, logsPage, reportPage, notify]);

  useEffect(() => {
    const t = setTimeout(loadTabList, 160);
    return () => clearTimeout(t);
  }, [loadTabList, refreshSignal]);

  const handleScanSubmit = async (e, quickIdentifier = null) => {
    if (e) e.preventDefault();
    const idValue = quickIdentifier || identifier;
    if (!scanCourseId || !idValue.trim()) {
      notify('Select a course and enter RFID UID or Enrollment No.', 'error');
      return;
    }
    setScanning(true);
    try {
      const res = await api.scanAttendance({
        identifier: idValue.trim(),
        course_id: Number(scanCourseId),
        attendance_date: scanDate,
        status: scanStatus,
      });
      notify(
        `${res.record.student_name} marked ${res.record.status} (${res.action}).`
      );
      if (!quickIdentifier) setIdentifier('');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setScanning(false);
    }
  };

  const handleBulkSave = async () => {
    if (!bulkCourseId || students.length === 0) {
      notify('Select a course and ensure students exist.', 'error');
      return;
    }
    setSavingBulk(true);
    try {
      const records = students.map((s) => ({
        student_id: s.student_id,
        status: bulkMap[s.student_id] || 'Present',
      }));
      const res = await api.bulkAttendance({
        course_id: Number(bulkCourseId),
        attendance_date: bulkDate,
        records,
      });
      notify(`Saved ${res.total} records (${res.inserted} new, ${res.updated} updated).`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingBulk(false);
    }
  };

  const handleDeleteLog = async (id) => {
    try {
      await api.deleteAttendance(id);
      notify('Attendance record deleted.');
      loadTabList();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-2">
        {canMark && (
          <>
            <button
              onClick={() => setSubTab('scan')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                subTab === 'scan' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              RFID / QR Scan
            </button>
            <button
              onClick={() => setSubTab('bulk')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                subTab === 'bulk' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Bulk Roll-Call
            </button>
          </>
        )}
        <button
          onClick={() => setSubTab('logs')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
            subTab === 'logs' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Attendance Logs
        </button>
        <button
          onClick={() => setSubTab('report')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
            subTab === 'report' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Percentage Reports
        </button>
      </div>

      {/* RFID / QR Scanner */}
      {subTab === 'scan' && canMark && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleScanSubmit}
            className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <ScanLine className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Smart RFID / QR Terminal</h3>
                <p className="text-xs text-slate-500">Scan card UID or type enrollment number</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                <select
                  value={scanCourseId}
                  onChange={(e) => setScanCourseId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.course_id} value={c.course_id}>
                      {c.course_code} — {c.course_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={scanDate}
                  onChange={(e) => setScanDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  RFID UID or Enrollment No
                </label>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="RFID-1001 or CS2024001"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={scanStatus}
                  onChange={(e) => setScanStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="Absent">Absent</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={scanning}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {scanning ? 'Recording...' : 'Record Attendance Scan'}
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-3">
            <h3 className="text-base font-bold text-slate-900">One-Tap Student Smart Cards</h3>
            <p className="text-xs text-slate-500">Click any student card below to simulate an instant RFID tap</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pt-1">
              {students.slice(0, 10).map((s) => (
                <button
                  key={s.student_id}
                  type="button"
                  disabled={scanning}
                  onClick={() => handleScanSubmit(null, s.rfid_uid || s.enrollment_no)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/50 p-3 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{s.full_name}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {s.rfid_uid || s.enrollment_no}
                    </div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Roll Call */}
      {subTab === 'bulk' && canMark && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-3">
              <select
                value={bulkCourseId}
                onChange={(e) => setBulkCourseId(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {c.course_code} — {c.course_name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={bulkDate}
                onChange={(e) => setBulkDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              onClick={handleBulkSave}
              disabled={savingBulk}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingBulk ? 'Saving...' : 'Save Roll-Call'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Enrollment</th>
                  <th className="px-5 py-3 font-semibold">Student</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.student_id}>
                    <td className="px-5 py-3 font-mono text-xs text-indigo-700">{s.enrollment_no}</td>
                    <td className="px-5 py-3 font-medium text-slate-900">{s.full_name}</td>
                    <td className="px-5 py-3">
                      <div className="inline-flex gap-1.5">
                        {['Present', 'Late', 'Absent'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setBulkMap({ ...bulkMap, [s.student_id]: st })}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                              bulkMap[s.student_id] === st
                                ? st === 'Present'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : st === 'Late'
                                  ? 'bg-amber-500 text-white border-amber-500'
                                  : 'bg-rose-600 text-white border-rose-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Logs or Reports Filters */}
      {(subTab === 'logs' || subTab === 'report') && (
        <>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setLogsPage(1);
                  setReportPage(1);
                }}
                placeholder="Search student name or enrollment no..."
                className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm"
              />
            </div>

            <select
              value={filterCourse}
              onChange={(e) => {
                setFilterCourse(e.target.value);
                setLogsPage(1);
                setReportPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_code}
                </option>
              ))}
            </select>

            {subTab === 'logs' ? (
              <select
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setLogsPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">All Statuses</option>
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Absent">Absent</option>
              </select>
            ) : (
              <>
                <select
                  value={filterDept}
                  onChange={(e) => {
                    setFilterDept(e.target.value);
                    setReportPage(1);
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.dept_id} value={d.dept_id}>
                      {d.dept_name}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lowOnly}
                    onChange={(e) => {
                      setLowOnly(e.target.checked);
                      setReportPage(1);
                    }}
                  />
                  &lt; 75% Alert Only
                </label>
              </>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-sm text-slate-400">Loading...</div>
            ) : subTab === 'logs' ? (
              logs.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-400">No attendance logs found.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Date</th>
                        <th className="px-5 py-3 font-semibold">Student</th>
                        <th className="px-5 py-3 font-semibold">Course</th>
                        <th className="px-5 py-3 font-semibold">Status</th>
                        {canMark && <th className="px-5 py-3 font-semibold text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {logs.map((row) => (
                        <tr key={row.attendance_id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-mono text-xs text-slate-700">
                            {row.attendance_date}
                          </td>
                          <td className="px-5 py-3">
                            <div className="font-semibold text-slate-900">{row.student_name}</div>
                            <div className="font-mono text-xs text-slate-500">{row.enrollment_no}</div>
                          </td>
                          <td className="px-5 py-3">
                            <span className="font-mono text-xs font-bold text-indigo-700">
                              {row.course_code}
                            </span>{' '}
                            <span className="text-slate-600">{row.course_name}</span>
                          </td>
                          <td className="px-5 py-3">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                row.status === 'Present'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : row.status === 'Late'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          {canMark && (
                            <td className="px-5 py-3 text-right">
                              <button
                                onClick={() => handleDeleteLog(row.attendance_id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : reports.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                No attendance report records match your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Student</th>
                      <th className="px-5 py-3 font-semibold">Department</th>
                      <th className="px-5 py-3 font-semibold">Sessions</th>
                      <th className="px-5 py-3 font-semibold">P / L / A</th>
                      <th className="px-5 py-3 font-semibold">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reports.map((r) => {
                      const low = r.total_sessions > 0 && r.attendance_pct < 75;
                      return (
                        <tr key={r.student_id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3">
                            <div className="font-semibold text-slate-900">{r.student_name}</div>
                            <div className="font-mono text-xs text-slate-500">{r.enrollment_no}</div>
                          </td>
                          <td className="px-5 py-3 text-slate-600">{r.dept_name || '—'}</td>
                          <td className="px-5 py-3 tabular-nums">{r.total_sessions}</td>
                          <td className="px-5 py-3 tabular-nums text-xs text-slate-600">
                            {r.present_count} / {r.late_count} / {r.absent_count}
                          </td>
                          <td className="px-5 py-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                                low
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {low && <AlertTriangle className="w-3 h-3" />}
                              {r.attendance_pct}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <Pagination
              pagination={subTab === 'logs' ? logsPagination : reportPagination}
              onPageChange={subTab === 'logs' ? setLogsPage : setReportPage}
            />
          </div>
        </>
      )}
    </div>
  );
}
