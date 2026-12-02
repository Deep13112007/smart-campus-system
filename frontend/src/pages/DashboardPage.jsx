import React, { useEffect, useState, useCallback } from 'react';
import {
  GraduationCap,
  Users,
  BookOpen,
  CheckCircle2,
  ScanLine,
  ArrowRight,
  Building2,
} from 'lucide-react';
import { api } from '../api/client';
import StatCard from '../components/StatCard';
import {
  AttendanceDonutChart,
  AttendanceTrendChart,
  DepartmentDistributionChart,
} from '../components/Charts';

const STATUS_BADGE = {
  Present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Late: 'bg-amber-50 text-amber-700 border-amber-200',
  Absent: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function DashboardPage({ refreshSignal, onNavigate, onError }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshSignal]);

  const summary = data?.summary || {
    totalStudents: 0,
    totalFaculty: 0,
    activeCourses: 0,
    totalDepartments: 0,
    totalEnrollments: 0,
    todayAttendancePercentage: 0,
    todayBreakdown: { total: 0, present: 0, late: 0, absent: 0 },
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <StatCard
          title="Total Students"
          value={loading ? '—' : summary.totalStudents}
          subtitle={`Across ${summary.totalDepartments} departments`}
          icon={GraduationCap}
          tone="indigo"
        />
        <StatCard
          title="Total Faculty"
          value={loading ? '—' : summary.totalFaculty}
          subtitle="Active teaching staff"
          icon={Users}
          tone="violet"
        />
        <StatCard
          title="Active Courses"
          value={loading ? '—' : summary.activeCourses}
          subtitle={`${summary.totalEnrollments} total subject enrollments`}
          icon={BookOpen}
          tone="amber"
        />
        <StatCard
          title="Today's Attendance"
          value={loading ? '—' : `${summary.todayAttendancePercentage}%`}
          subtitle={`${summary.todayBreakdown.present + summary.todayBreakdown.late} of ${summary.todayBreakdown.total} scans present/late`}
          icon={CheckCircle2}
          tone="emerald"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">7-Day Attendance Trend</h3>
              <p className="text-xs text-slate-500">Daily Present + Late rate across all courses</p>
            </div>
            <button
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Open Scanner <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <AttendanceTrendChart data={data?.attendanceTrend || []} />
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Today's Breakdown</h3>
            <p className="text-xs text-slate-500 mb-5">Live RFID & QR check-in distribution</p>
          </div>
          <AttendanceDonutChart
            breakdown={summary.todayBreakdown}
            percentage={summary.todayAttendancePercentage}
          />
        </div>
      </div>

      {/* Department Distribution & Course Attendance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Department Footprint</h3>
              <p className="text-xs text-slate-500">Students, faculty & courses per department</p>
            </div>
            <button
              onClick={() => onNavigate('departments')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Manage <Building2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <DepartmentDistributionChart departments={data?.departmentDistribution || []} />
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Course Attendance Health</h3>
              <p className="text-xs text-slate-500">Cumulative attendance % per subject</p>
            </div>
            <button
              onClick={() => onNavigate('dbms')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View SQL Joins <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-3.5">
            {(data?.courseAttendance || []).length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">No course data available.</p>
            ) : (
              data.courseAttendance.map((c) => (
                <div key={c.course_code} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 truncate pr-2">
                      <span className="font-mono text-indigo-600 mr-1.5">{c.course_code}</span>
                      {c.course_name}
                    </span>
                    <span className="font-semibold text-slate-700 tabular-nums shrink-0">
                      {c.attendance_pct}% ({c.total_scans} logs)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        c.attendance_pct >= 75
                          ? 'bg-emerald-500'
                          : c.attendance_pct >= 50
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.max(Number(c.attendance_pct || 0), 3)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent RFID/QR Scans */}
      <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <ScanLine className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Recent Smart Attendance Scans</h3>
              <p className="text-xs text-slate-500">Latest RFID & QR logs persisted in Oracle</p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('attendance')}
            className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
          >
            Simulate Scan
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-6 py-3 font-semibold">Student</th>
                <th className="px-6 py-3 font-semibold">RFID UID</th>
                <th className="px-6 py-3 font-semibold">Course</th>
                <th className="px-6 py-3 font-semibold">Date</th>
                <th className="px-6 py-3 font-semibold">Scan Time</th>
                <th className="px-6 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.recentScans || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                    No recent scans recorded.
                  </td>
                </tr>
              ) : (
                data.recentScans.map((scan) => (
                  <tr key={scan.attendance_id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-slate-900">{scan.student_name}</div>
                      <div className="text-xs font-mono text-slate-500">{scan.enrollment_no}</div>
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-600">
                      {scan.rfid_uid || '—'}
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="font-mono text-xs font-semibold text-indigo-600 mr-1.5">
                        {scan.course_code}
                      </span>
                      <span className="text-slate-700">{scan.course_name}</span>
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-600">
                      {scan.attendance_date}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-600">
                      {scan.scan_time_only || '—'}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          STATUS_BADGE[scan.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {scan.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
