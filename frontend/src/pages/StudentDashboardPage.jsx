import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  ScanLine,
  Library,
  AlertTriangle,
  CalendarClock,
  Megaphone,
  Pin,
} from 'lucide-react';
import { api } from '../api/client';
import StatCard from '../components/StatCard';

const GRADE_COLORS = {
  'A+': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  A: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'B+': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  B: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'C+': 'bg-amber-50 text-amber-700 border-amber-200',
  C: 'bg-amber-50 text-amber-700 border-amber-200',
  D: 'bg-orange-50 text-orange-700 border-orange-200',
  F: 'bg-rose-50 text-rose-700 border-rose-200',
  NA: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function StudentDashboardPage({ refreshSignal, onNavigate, onError }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getStudentDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active && onError) onError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshSignal, onError]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-500">
        No student academic profile is linked to this account yet.
      </div>
    );
  }

  const { student, academics, attendance, enrollments, timetable, notices, activeLoans } = data;
  const lowAttendance = attendance.total_sessions > 0 && attendance.attendance_pct < 75;

  return (
    <div className="space-y-6">
      {/* Student Profile Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-300 font-semibold uppercase tracking-wider">
            <span>{student.enrollment_no}</span>
            <span>·</span>
            <span>{student.dept_name || 'General'}</span>
          </div>
          <h2 className="text-2xl font-bold mt-1">{student.full_name}</h2>
          <p className="text-xs text-slate-300 mt-1">
            Semester {student.semester} · RFID: {student.rfid_uid || 'Not Assigned'} · {student.email}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('rooms')}
            className="rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold transition-colors"
          >
            Book Study Room
          </button>
          <button
            onClick={() => onNavigate('library')}
            className="rounded-xl bg-indigo-500 hover:bg-indigo-600 px-3.5 py-2 text-xs font-semibold transition-colors"
          >
            Browse Library
          </button>
        </div>
      </div>

      {lowAttendance && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900">
            <span className="font-bold">Attendance Warning:</span> Your cumulative attendance is{' '}
            <span className="font-bold">{attendance.attendance_pct}%</span>, which is below the 75% eligibility threshold.
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Cumulative GPA"
          value={academics.cgpa.toFixed(2)}
          subtitle={`${academics.gradedCredits} / ${academics.totalCredits} credits graded`}
          icon={Award}
          tone="indigo"
        />
        <StatCard
          title="Attendance Rate"
          value={`${attendance.attendance_pct}%`}
          subtitle={`${attendance.present_count} P · ${attendance.late_count} L · ${attendance.absent_count} A`}
          icon={ScanLine}
          tone={attendance.attendance_pct >= 75 ? 'emerald' : 'amber'}
        />
        <StatCard
          title="Enrolled Courses"
          value={academics.enrolledCoursesCount}
          subtitle={`${academics.totalCredits} total credits this term`}
          icon={BookOpen}
          tone="violet"
        />
        <StatCard
          title="Borrowed Items"
          value={activeLoans.length}
          subtitle="Active library books & kits"
          icon={Library}
          tone="amber"
        />
      </div>

      {/* Grades & Per-Course Attendance Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Course Results & Attendance</h3>
            <p className="text-xs text-slate-500">Your marks, grades, and attendance per subject</p>
          </div>
          <button
            onClick={() => onNavigate('attendance')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Detailed Logs →
          </button>
        </div>

        {enrollments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            You are not enrolled in any courses yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Course</th>
                  <th className="px-5 py-3 font-semibold">Instructor</th>
                  <th className="px-5 py-3 font-semibold">Credits</th>
                  <th className="px-5 py-3 font-semibold">Marks</th>
                  <th className="px-5 py-3 font-semibold">Grade</th>
                  <th className="px-5 py-3 font-semibold">Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrollments.map((e) => (
                  <tr key={e.enrollment_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-mono text-xs font-semibold text-indigo-600">
                        {e.course_code}
                      </div>
                      <div className="font-medium text-slate-900">{e.course_name}</div>
                      {e.remarks && <div className="text-[11px] text-slate-500 mt-0.5">{e.remarks}</div>}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{e.faculty_name || 'TBA'}</td>
                    <td className="px-5 py-3.5 tabular-nums">{e.credits}</td>
                    <td className="px-5 py-3.5 tabular-nums font-medium">
                      {e.marks !== null && e.marks !== undefined ? `${e.marks}/100` : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                          GRADE_COLORS[e.grade] || GRADE_COLORS.NA
                        }`}
                      >
                        {e.grade}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold tabular-nums text-slate-800">
                          {e.course_attendance_pct}%
                        </span>
                        <span className="text-xs text-slate-400">
                          ({e.attended_sessions}/{e.total_sessions})
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Timetable + Notices & Loans */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-indigo-600" />
              Weekly Class Schedule
            </h3>
            <button
              onClick={() => onNavigate('rooms')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Full Timetable →
            </button>
          </div>
          {timetable.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No timetable slots assigned yet.</p>
          ) : (
            <div className="space-y-2.5">
              {timetable.map((slot) => (
                <div
                  key={slot.timetable_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-indigo-700 mr-2">{slot.day_of_week}</span>
                    <span className="font-mono font-semibold text-slate-900">{slot.course_code}</span>{' '}
                    <span className="text-slate-600">{slot.course_name}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold text-slate-800 tabular-nums">
                      {slot.start_time}–{slot.end_time}
                    </div>
                    <div className="text-[11px] text-slate-500">{slot.room_code}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-indigo-600" />
                Recent Notices
              </h3>
              <button
                onClick={() => onNavigate('notices')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                All Notices →
              </button>
            </div>
            {notices.length === 0 ? (
              <p className="text-sm text-slate-400 py-4 text-center">No notices right now.</p>
            ) : (
              <div className="space-y-2.5">
                {notices.slice(0, 3).map((n) => (
                  <div key={n.notice_id} className="rounded-xl border border-slate-100 p-3 bg-slate-50/70">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                        {n.category}
                      </span>
                      {n.is_pinned && <Pin className="w-3 h-3 text-amber-500" />}
                    </div>
                    <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {activeLoans.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Active Library Loans
              </h4>
              <div className="space-y-2">
                {activeLoans.map((l) => (
                  <div key={l.loan_id} className="flex items-center justify-between text-xs bg-amber-50/60 border border-amber-100 rounded-lg px-3 py-2">
                    <span className="font-medium text-slate-800 truncate pr-2">{l.title}</span>
                    <span className="text-amber-800 font-semibold shrink-0">Due {l.due_date}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
