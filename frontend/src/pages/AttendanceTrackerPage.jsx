import React, { useEffect, useState, useCallback } from 'react';
import {
  ScanLine,
  Radio,
  QrCode,
  CheckCircle2,
  Clock,
  XCircle,
  ClipboardCheck,
  BarChart3,
  Trash2,
  Filter,
} from 'lucide-react';
import { api } from '../api/client';

function getTodayIso() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const STATUS_STYLES = {
  Present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Late: 'bg-amber-50 text-amber-700 border-amber-200',
  Absent: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function AttendanceTrackerPage({ refreshSignal, notify }) {
  const [mode, setMode] = useState('scanner'); // scanner | rollcall | reports

  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);

  // Scanner state
  const [scanCourseId, setScanCourseId] = useState('');
  const [scanDate, setScanDate] = useState(getTodayIso());
  const [scanStatus, setScanStatus] = useState('Present');
  const [scanInput, setScanInput] = useState('');
  const [scanMethod, setScanMethod] = useState('RFID');
  const [scanning, setScanning] = useState(false);
  const [lastScanResult, setLastScanResult] = useState(null);

  // Roll-call state
  const [rollCourseId, setRollCourseId] = useState('');
  const [rollDate, setRollDate] = useState(getTodayIso());
  const [rollEnrollments, setRollEnrollments] = useState([]);
  const [rollStatuses, setRollStatuses] = useState({});
  const [savingRoll, setSavingRoll] = useState(false);

  // Reports state
  const [reportView, setReportView] = useState('summary'); // summary | logs
  const [filterStudentId, setFilterStudentId] = useState('');
  const [filterCourseId, setFilterCourseId] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [studentReports, setStudentReports] = useState([]);
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [loadingReports, setLoadingReports] = useState(false);

  const loadBase = useCallback(async () => {
    try {
      const [courseList, studentList] = await Promise.all([api.getCourses(), api.getStudents()]);
      setCourses(courseList);
      setStudents(studentList);
      if (courseList.length > 0) {
        setScanCourseId((prev) => prev || String(courseList[0].course_id));
        setRollCourseId((prev) => prev || String(courseList[0].course_id));
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [notify]);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const [summaryRows, logRows] = await Promise.all([
        api.getAttendanceReport({
          student_id: filterStudentId,
          course_id: filterCourseId,
        }),
        api.getAttendance({
          student_id: filterStudentId,
          course_id: filterCourseId,
          date: filterDate,
          status: filterStatus,
        }),
      ]);
      setStudentReports(summaryRows);
      setAttendanceLogs(logRows);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingReports(false);
    }
  }, [filterStudentId, filterCourseId, filterDate, filterStatus, notify]);

  const loadRollCall = useCallback(async () => {
    if (!rollCourseId) return;
    try {
      const [enrolls, existingLogs] = await Promise.all([
        api.getEnrollments({ course_id: rollCourseId }),
        api.getAttendance({ course_id: rollCourseId, date: rollDate }),
      ]);
      setRollEnrollments(enrolls);
      const map = {};
      enrolls.forEach((en) => {
        const match = existingLogs.find((l) => l.student_id === en.student_id);
        map[en.student_id] = match ? match.status : 'Present';
      });
      setRollStatuses(map);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [rollCourseId, rollDate, notify]);

  useEffect(() => {
    loadBase();
  }, [loadBase, refreshSignal]);

  useEffect(() => {
    loadReports();
  }, [loadReports, refreshSignal]);

  useEffect(() => {
    if (mode === 'rollcall') {
      loadRollCall();
    }
  }, [mode, loadRollCall]);

  const triggerScan = async (identifierOverride) => {
    const code = (identifierOverride ?? scanInput).trim();
    if (!code) {
      notify('Enter or tap an RFID UID or Enrollment No.', 'error');
      return;
    }
    if (!scanCourseId) {
      notify('Select a subject first.', 'error');
      return;
    }
    setScanning(true);
    try {
      const res = await api.scanAttendance({
        identifier: code,
        course_id: Number(scanCourseId),
        attendance_date: scanDate,
        status: scanStatus,
      });
      setLastScanResult(res);
      if (!identifierOverride) setScanInput('');
      notify(
        `${res.record.student_name} marked ${res.record.status} (${res.action}) for ${res.record.course_code}`
      );
      loadReports();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setScanning(false);
    }
  };

  const handleBulkSave = async () => {
    if (!rollCourseId || rollEnrollments.length === 0) return;
    setSavingRoll(true);
    try {
      const records = rollEnrollments.map((en) => ({
        student_id: en.student_id,
        status: rollStatuses[en.student_id] || 'Present',
      }));
      const res = await api.bulkAttendance({
        course_id: Number(rollCourseId),
        attendance_date: rollDate,
        records,
      });
      notify(`Saved ${res.total} records (${res.inserted} new, ${res.updated} updated).`);
      loadReports();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingRoll(false);
    }
  };

  const handleDeleteLog = async (id) => {
    try {
      await api.deleteAttendance(id);
      notify('Attendance log deleted.');
      loadReports();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="inline-flex flex-wrap rounded-xl bg-slate-200/70 p-1 gap-1">
        <button
          onClick={() => setMode('scanner')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            mode === 'scanner'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ScanLine className="w-4 h-4" />
          RFID / QR Scanner Simulator
        </button>
        <button
          onClick={() => setMode('rollcall')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            mode === 'rollcall'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          Subject & Date Roll-Call
        </button>
        <button
          onClick={() => setMode('reports')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            mode === 'reports'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          Student Attendance Reports
        </button>
      </div>

      {/* MODE 1: RFID / QR SCANNER SIMULATOR */}
      {mode === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Scanner Terminal */}
          <div className="lg:col-span-3 space-y-5">
            <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
                    {scanMethod === 'RFID' ? (
                      <Radio className="w-5 h-5" />
                    ) : (
                      <QrCode className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Smart {scanMethod} Terminal
                    </h3>
                    <p className="text-xs text-slate-500">
                      Logs timestamped attendance directly into Oracle table{' '}
                      <code className="font-mono text-indigo-600">SMART_ATTENDANCE</code>
                    </p>
                  </div>
                </div>

                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setScanMethod('RFID')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md ${
                      scanMethod === 'RFID' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    RFID Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setScanMethod('QR')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md ${
                      scanMethod === 'QR' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    QR Mode
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Active Subject / Course
                  </label>
                  <select
                    value={scanCourseId}
                    onChange={(e) => setScanCourseId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    {courses.map((c) => (
                      <option key={c.course_id} value={c.course_id}>
                        {c.course_code} — {c.course_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Attendance Date
                  </label>
                  <input
                    type="date"
                    value={scanDate}
                    onChange={(e) => setScanDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mark Status
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {['Present', 'Late', 'Absent'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setScanStatus(st)}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all ${
                        scanStatus === st
                          ? st === 'Present'
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                            : st === 'Late'
                            ? 'bg-amber-500 border-amber-500 text-white shadow-sm'
                            : 'bg-rose-600 border-rose-600 text-white shadow-sm'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  triggerScan();
                }}
                className="flex gap-2.5"
              >
                <input
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder={
                    scanMethod === 'RFID'
                      ? 'Scan or type RFID UID (e.g. RFID-A1001)'
                      : 'Scan or type Enrollment No (e.g. SC2026CSE001)'
                  }
                  className="flex-1 px-4 py-3 text-sm font-mono rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={scanning}
                  className="px-6 py-3 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 shadow-sm"
                >
                  {scanning ? 'Scanning...' : 'Log Scan'}
                </button>
              </form>

              {lastScanResult && (
                <div className="rounded-2xl bg-slate-900 text-white p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">
                          {lastScanResult.record.student_name}
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/10 text-indigo-200">
                          {lastScanResult.record.enrollment_no}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {lastScanResult.record.course_code} · {lastScanResult.record.attendance_date}{' '}
                        · Scan Time: {lastScanResult.record.scan_time}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!lastScanResult.enrolled && (
                      <span className="text-[11px] px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 font-medium">
                        Not Enrolled in Subject
                      </span>
                    )}
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-500 text-white">
                      {lastScanResult.record.status} ({lastScanResult.action})
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Quick-Tap RFID Cards */}
          <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm flex flex-col">
            <div className="mb-3">
              <h3 className="text-sm font-bold text-slate-900">Quick-Tap Student Smart Cards</h3>
              <p className="text-xs text-slate-500">
                Click any student badge to simulate an instant {scanMethod} tap
              </p>
            </div>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {students.map((s) => (
                <button
                  key={s.student_id}
                  type="button"
                  disabled={scanning}
                  onClick={() =>
                    triggerScan(scanMethod === 'RFID' && s.rfid_uid ? s.rfid_uid : s.enrollment_no)
                  }
                  className="w-full text-left rounded-xl border border-slate-200 p-3 hover:border-indigo-400 hover:bg-indigo-50/40 transition-all flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">
                      {s.full_name}
                    </div>
                    <div className="text-xs font-mono text-slate-500 truncate">
                      {scanMethod === 'RFID' ? s.rfid_uid || s.enrollment_no : s.enrollment_no}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                    Tap {scanMethod}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: SUBJECT & DATE ROLL CALL */}
      {mode === 'rollcall' && (
        <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                <select
                  value={rollCourseId}
                  onChange={(e) => setRollCourseId(e.target.value)}
                  className="px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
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
                  value={rollDate}
                  onChange={(e) => setRollDate(e.target.value)}
                  className="px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            </div>
            <button
              onClick={handleBulkSave}
              disabled={savingRoll || rollEnrollments.length === 0}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingRoll ? 'Saving to Oracle...' : 'Save Roll-Call'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">Enrollment No</th>
                  <th className="px-6 py-3.5 font-semibold">Student Name</th>
                  <th className="px-6 py-3.5 font-semibold">Department</th>
                  <th className="px-6 py-3.5 font-semibold text-right">Attendance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rollEnrollments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-10 text-center text-slate-400">
                      No students are enrolled in this course yet. Enroll students in the Courses & Enrollments tab.
                    </td>
                  </tr>
                ) : (
                  rollEnrollments.map((en) => {
                    const current = rollStatuses[en.student_id] || 'Present';
                    return (
                      <tr key={en.enrollment_id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                          {en.enrollment_no}
                        </td>
                        <td className="px-6 py-3.5 font-semibold text-slate-900">
                          {en.student_name}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">{en.student_dept || '—'}</td>
                        <td className="px-6 py-3.5">
                          <div className="flex justify-end gap-2">
                            {[
                              { val: 'Present', icon: CheckCircle2 },
                              { val: 'Late', icon: Clock },
                              { val: 'Absent', icon: XCircle },
                            ].map(({ val, icon: Icon }) => (
                              <button
                                key={val}
                                type="button"
                                onClick={() =>
                                  setRollStatuses((prev) => ({ ...prev, [en.student_id]: val }))
                                }
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                                  current === val
                                    ? val === 'Present'
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : val === 'Late'
                                      ? 'bg-amber-500 border-amber-500 text-white'
                                      : 'bg-rose-600 border-rose-600 text-white'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                                {val}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODE 3: REPORTS & LOGS */}
      {mode === 'reports' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Filter className="w-3.5 h-3.5" /> Filters:
              </span>
              <select
                value={filterStudentId}
                onChange={(e) => setFilterStudentId(e.target.value)}
                className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white"
              >
                <option value="">All Students</option>
                {students.map((s) => (
                  <option key={s.student_id} value={s.student_id}>
                    {s.enrollment_no} — {s.full_name}
                  </option>
                ))}
              </select>

              <select
                value={filterCourseId}
                onChange={(e) => setFilterCourseId(e.target.value)}
                className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white"
              >
                <option value="">All Subjects</option>
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {c.course_code} — {c.course_name}
                  </option>
                ))}
              </select>

              {reportView === 'logs' && (
                <>
                  <input
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="Present">Present</option>
                    <option value="Late">Late</option>
                    <option value="Absent">Absent</option>
                  </select>
                </>
              )}
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                onClick={() => setReportView('summary')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  reportView === 'summary' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Per-Student Summary
              </button>
              <button
                onClick={() => setReportView('logs')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  reportView === 'logs' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Detailed Scan Logs ({attendanceLogs.length})
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              {reportView === 'summary' ? (
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Student</th>
                      <th className="px-5 py-3.5 font-semibold">Department</th>
                      <th className="px-5 py-3.5 font-semibold">Total</th>
                      <th className="px-5 py-3.5 font-semibold">Present</th>
                      <th className="px-5 py-3.5 font-semibold">Late</th>
                      <th className="px-5 py-3.5 font-semibold">Absent</th>
                      <th className="px-5 py-3.5 font-semibold">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingReports ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                          Calculating attendance report...
                        </td>
                      </tr>
                    ) : studentReports.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                          No students match the selected filter.
                        </td>
                      </tr>
                    ) : (
                      studentReports.map((r) => (
                        <tr key={r.student_id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900">{r.student_name}</div>
                            <div className="text-xs font-mono text-slate-500">{r.enrollment_no}</div>
                          </td>
                          <td className="px-5 py-3.5 text-slate-600">{r.dept_name || '—'}</td>
                          <td className="px-5 py-3.5 tabular-nums font-medium">{r.total_sessions}</td>
                          <td className="px-5 py-3.5 tabular-nums text-emerald-700 font-semibold">
                            {r.present_count}
                          </td>
                          <td className="px-5 py-3.5 tabular-nums text-amber-700 font-semibold">
                            {r.late_count}
                          </td>
                          <td className="px-5 py-3.5 tabular-nums text-rose-700 font-semibold">
                            {r.absent_count}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="w-24 h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    r.attendance_pct >= 75
                                      ? 'bg-emerald-500'
                                      : r.attendance_pct >= 50
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500'
                                  }`}
                                  style={{ width: `${r.attendance_pct}%` }}
                                />
                              </div>
                              <span
                                className={`text-xs font-bold tabular-nums ${
                                  r.attendance_pct >= 75 ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {r.attendance_pct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Date</th>
                      <th className="px-5 py-3.5 font-semibold">Student</th>
                      <th className="px-5 py-3.5 font-semibold">RFID UID</th>
                      <th className="px-5 py-3.5 font-semibold">Course</th>
                      <th className="px-5 py-3.5 font-semibold">Scan Time</th>
                      <th className="px-5 py-3.5 font-semibold">Status</th>
                      <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceLogs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                          No attendance logs found for these filters.
                        </td>
                      </tr>
                    ) : (
                      attendanceLogs.map((log) => (
                        <tr key={log.attendance_id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                            {log.attendance_date}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900">{log.student_name}</div>
                            <div className="text-xs font-mono text-slate-500">{log.enrollment_no}</div>
                          </td>
                          <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                            {log.rfid_uid || '—'}
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="font-mono text-xs font-bold text-indigo-600 mr-1.5">
                              {log.course_code}
                            </span>
                            <span className="text-slate-700">{log.course_name}</span>
                          </td>
                          <td className="px-5 py-3.5 font-mono text-xs text-slate-500">
                            {log.scan_time}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                STATUS_STYLES[log.status] || 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {log.status}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              onClick={() => handleDeleteLog(log.attendance_id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              title="Delete log"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
