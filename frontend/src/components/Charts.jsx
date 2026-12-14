import React, { useState } from 'react';

export function AttendanceDonutChart({ breakdown, percentage }) {
  const total = breakdown?.total || 0;
  const present = breakdown?.present || 0;
  const late = breakdown?.late || 0;
  const absent = breakdown?.absent || 0;

  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  const presentFrac = total > 0 ? present / total : 0;
  const lateFrac = total > 0 ? late / total : 0;
  const absentFrac = total > 0 ? absent / total : 0;

  const presentLen = presentFrac * circumference;
  const lateLen = lateFrac * circumference;
  const absentLen = absentFrac * circumference;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-36 h-36 shrink-0">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="14" />
          {total > 0 && (
            <>
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#10b981"
                strokeWidth="14"
                strokeDasharray={`${presentLen} ${circumference}`}
                strokeDashoffset={0}
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="14"
                strokeDasharray={`${lateLen} ${circumference}`}
                strokeDashoffset={-presentLen}
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#f43f5e"
                strokeWidth="14"
                strokeDasharray={`${absentLen} ${circumference}`}
                strokeDashoffset={-(presentLen + lateLen)}
              />
            </>
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-slate-900 tabular-nums">{percentage}%</span>
          <span className="text-[11px] font-medium text-slate-500">Today</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Present
          </span>
          <span className="font-semibold text-slate-900 tabular-nums">{present}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            Late
          </span>
          <span className="font-semibold text-slate-900 tabular-nums">{late}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Absent
          </span>
          <span className="font-semibold text-slate-900 tabular-nums">{absent}</span>
        </div>
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Total Scans Today</span>
          <span className="font-semibold text-slate-700 tabular-nums">{total}</span>
        </div>
      </div>
    </div>
  );
}

export function AttendanceTrendChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data.length) {
    return (
      <div className="h-52 flex items-center justify-center text-sm text-slate-400">
        No attendance logs recorded in the last 7 days.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-52 flex items-end gap-2 sm:gap-3 pt-6 pb-2 px-2">
        {data.map((item, idx) => {
          const pct = Math.max(0, Math.min(100, Number(item.attendance_pct || 0)));
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={item.att_date}
              className="flex-1 flex flex-col items-center gap-2 h-full justify-end group relative"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {isHovered && (
                <div className="absolute -top-2 z-10 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg">
                  <div className="font-semibold">
                    {item.label}: {pct}%
                  </div>
                  <div className="text-slate-300">
                    P: {item.present_count} · L: {item.late_count} · A: {item.absent_count}
                  </div>
                </div>
              )}
              <span className="text-[11px] font-semibold text-slate-600 tabular-nums">{pct}%</span>
              <div className="w-full max-w-[44px] h-32 rounded-xl bg-slate-100 flex items-end overflow-hidden p-1">
                <div
                  className={`w-full rounded-lg transition-all duration-300 ${
                    pct >= 75
                      ? 'bg-gradient-to-t from-indigo-600 to-indigo-400'
                      : pct >= 50
                      ? 'bg-gradient-to-t from-amber-500 to-amber-400'
                      : 'bg-gradient-to-t from-rose-500 to-rose-400'
                  } ${isHovered ? 'brightness-110' : ''}`}
                  style={{ height: `${Math.max(pct, 6)}%` }}
                />
              </div>
              <span className="text-[11px] font-medium text-slate-500 truncate max-w-full">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DepartmentDistributionChart({ departments = [] }) {
  if (!departments.length) {
    return (
      <div className="h-52 flex items-center justify-center text-sm text-slate-400">
        No departments available.
      </div>
    );
  }

  const maxStudents = Math.max(
    ...departments.map((d) => Math.max(Number(d.student_count || 0), Number(d.enrollment_count || 0))),
    1
  );

  return (
    <div className="space-y-4">
      {departments.map((dept) => {
        const students = Number(dept.student_count || 0);
        const enrollments = Number(dept.enrollment_count || 0);
        const faculty = Number(dept.faculty_count || 0);
        const courses = Number(dept.course_count || 0);
        const stuPct = Math.max((students / maxStudents) * 100, students > 0 ? 8 : 2);
        const enrPct = Math.max((enrollments / maxStudents) * 100, enrollments > 0 ? 8 : 2);

        return (
          <div key={dept.dept_id} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 truncate pr-2">{dept.dept_name}</span>
              <span className="text-slate-500 shrink-0 tabular-nums">
                {students} stu · {enrollments} enr · {faculty} fac · {courses} crs
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden" title="Students">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-500"
                  style={{ width: `${stuPct}%` }}
                />
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden" title="Course Enrollments">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${enrPct}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
      <div className="flex items-center gap-4 pt-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2 rounded-full bg-indigo-600" /> Students
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2 rounded-full bg-emerald-500" /> Course Enrollments
        </span>
      </div>
    </div>
  );
}

export function RoomUsageChart({ rooms = [] }) {
  if (!rooms.length) {
    return (
      <div className="h-52 flex items-center justify-center text-sm text-slate-400">
        No classrooms or labs configured.
      </div>
    );
  }

  const maxUsage = Math.max(...rooms.map((r) => Number(r.total_usage || 0)), 1);

  return (
    <div className="space-y-3.5">
      {rooms.map((room) => {
        const tt = Number(room.timetable_slots || 0);
        const bk = Number(room.active_bookings || 0);
        const total = tt + bk;
        const ttPct = (tt / maxUsage) * 100;
        const bkPct = (bk / maxUsage) * 100;

        return (
          <div key={room.room_id} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono font-semibold text-slate-800">{room.room_code}</span>
                <span className="text-slate-500 truncate">{room.room_name}</span>
              </div>
              <span className="text-slate-500 shrink-0 tabular-nums">
                {tt} classes · {bk} bookings
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
              {tt > 0 && (
                <div
                  className="h-full bg-indigo-500 transition-all duration-500"
                  style={{ width: `${Math.max(ttPct, 5)}%` }}
                  title={`Timetable Classes: ${tt}`}
                />
              )}
              {bk > 0 && (
                <div
                  className="h-full bg-amber-500 transition-all duration-500"
                  style={{ width: `${Math.max(bkPct, 5)}%` }}
                  title={`Room Bookings: ${bk}`}
                />
              )}
              {total === 0 && <div className="h-full bg-slate-200 w-[2%]" />}
            </div>
          </div>
        );
      })}
      <div className="flex items-center gap-4 pt-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2 rounded-full bg-indigo-500" /> Scheduled Classes
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2 rounded-full bg-amber-500" /> Event Bookings
        </span>
      </div>
    </div>
  );
}
