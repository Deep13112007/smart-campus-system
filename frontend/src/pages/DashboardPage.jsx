import React, { useEffect, useState } from 'react';
import {
  GraduationCap,
  Users,
  BookOpen,
  ScanLine,
  CalendarClock,
  Library,
  ArrowRight,
  Clock,
  Pin,
} from 'lucide-react';
import { api } from '../api/client';
import StatCard from '../components/StatCard';
import {
  AttendanceDonutChart,
  AttendanceTrendChart,
  DepartmentDistributionChart,
  RoomUsageChart,
} from '../components/Charts';

const STATUS_STYLES = {
  Present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Late: 'bg-amber-50 text-amber-700 border-amber-200',
  Absent: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function DashboardPage({ refreshSignal, onNavigate, onError }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getDashboard()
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
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  const summary = data?.summary || {};

  return (
    <div className="space-y-6">
      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        <StatCard
          title="Total Students"
          value={summary.totalStudents ?? 0}
          subtitle={`Across ${summary.totalDepartments ?? 0} academic departments`}
          icon={GraduationCap}
          tone="indigo"
        />
        <StatCard
          title="Total Teachers"
          value={summary.totalFaculty ?? 0}
          subtitle="Active faculty & instructors"
          icon={Users}
          tone="violet"
        />
        <StatCard
          title="Active Courses"
          value={summary.activeCourses ?? 0}
          subtitle={`${summary.totalEnrollments ?? 0} student course enrollments`}
          icon={BookOpen}
          tone="amber"
        />
        <StatCard
          title="Today's Attendance"
          value={`${summary.todayAttendancePercentage ?? 0}%`}
          subtitle={`${summary.todayBreakdown?.total ?? 0} scans recorded today`}
          icon={ScanLine}
          tone="emerald"
        />
        <StatCard
          title="Rooms & Bookings"
          value={summary.activeBookings ?? 0}
          subtitle={`${summary.totalRooms ?? 0} active classrooms & labs`}
          icon={CalendarClock}
          tone="indigo"
        />
        <StatCard
          title="Library Borrowed"
          value={summary.borrowedResources ?? 0}
          subtitle="Active issued books & kits"
          icon={Library}
          tone="violet"
        />
      </div>

      {/* Attendance Trend + Today Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">7-Day Attendance Trend</h3>
              <p className="text-xs text-slate-500">
                Daily attendance rate aggregated from smart attendance logs
              </p>
            </div>
            <button
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 shrink-0"
            >
              Open Tracker <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <AttendanceTrendChart data={data?.attendanceTrend || []} />
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Today's Breakdown</h3>
            <p className="text-xs text-slate-500">Present, Late & Absent distribution</p>
          </div>
          <AttendanceDonutChart
            breakdown={summary.todayBreakdown}
            percentage={summary.todayAttendancePercentage ?? 0}
          />
        </div>
      </div>

      {/* Department Enrollment + Room Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Department Enrollment & Size</h3>
              <p className="text-xs text-slate-500">Students vs. course enrollments per department</p>
            </div>
            <button
              onClick={() => onNavigate('departments')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Departments →
            </button>
          </div>
          <DepartmentDistributionChart departments={data?.departmentDistribution || []} />
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Classroom & Lab Utilization</h3>
              <p className="text-xs text-slate-500">Timetable classes & room bookings per venue</p>
            </div>
            <button
              onClick={() => onNavigate('rooms')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Manage Rooms →
            </button>
          </div>
          <RoomUsageChart rooms={data?.roomUsage || []} />
        </div>
      </div>

      {/* Course Attendance Health + Recent Scans + Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Course Attendance Health</h3>
              <p className="text-xs text-slate-500">Cumulative attendance by course</p>
            </div>
            <button
              onClick={() => onNavigate('courses')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Courses →
            </button>
          </div>
          <div className="space-y-3">
            {(data?.courseAttendance || []).slice(0, 6).map((c) => {
              const pct = Number(c.attendance_pct || 0);
              return (
                <div key={c.course_code} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 truncate pr-2">
                      <span className="font-mono font-semibold text-slate-900">{c.course_code}</span>{' '}
                      {c.course_name}
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums shrink-0">{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 75 ? 'bg-emerald-500' : pct > 0 ? 'bg-amber-500' : 'bg-slate-300'
                      }`}
                      style={{ width: `${Math.max(pct, 3)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Recent Scans</h3>
              <p className="text-xs text-slate-500">Latest RFID & roll-call logs</p>
            </div>
            <button
              onClick={() => onNavigate('attendance')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Logs →
            </button>
          </div>
          {!data?.recentScans?.length ? (
            <div className="py-10 text-center text-sm text-slate-400">No scans recorded yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentScans.slice(0, 5).map((scan) => (
                <div key={scan.attendance_id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">
                      {scan.student_name}
                    </p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1">
                      <span className="font-mono">{scan.course_code}</span> ·{' '}
                      <Clock className="w-3 h-3" /> {scan.scan_time_only}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                      STATUS_STYLES[scan.status] || 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {scan.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Campus Notices</h3>
              <p className="text-xs text-slate-500">Latest pinned & recent circulars</p>
            </div>
            <button
              onClick={() => onNavigate('notices')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View All →
            </button>
          </div>
          {!data?.recentNotices?.length ? (
            <div className="py-10 text-center text-sm text-slate-400">No notices posted.</div>
          ) : (
            <div className="space-y-3">
              {data.recentNotices.map((n) => (
                <div
                  key={n.notice_id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                      {n.category}
                    </span>
                    {n.is_pinned && <Pin className="w-3.5 h-3.5 text-amber-500" />}
                  </div>
                  <p className="text-xs font-semibold text-slate-800 line-clamp-2">{n.title}</p>
                  <p className="text-[11px] text-slate-400">{n.created_date}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
