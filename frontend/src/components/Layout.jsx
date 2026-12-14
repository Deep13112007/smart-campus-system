import React, { useState } from 'react';
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  Building2,
  BookOpen,
  ScanLine,
  CalendarClock,
  Megaphone,
  Library,
  TerminalSquare,
  Database,
  RefreshCw,
  LogOut,
  Menu,
  X,
} from 'lucide-react';

const ALL_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'teacher', 'student'] },
  { id: 'students', label: 'Students', icon: GraduationCap, roles: ['admin', 'teacher'] },
  { id: 'faculty', label: 'Teachers', icon: Users, roles: ['admin', 'teacher', 'student'] },
  { id: 'departments', label: 'Departments', icon: Building2, roles: ['admin', 'teacher', 'student'] },
  { id: 'courses', label: 'Courses & Grades', icon: BookOpen, roles: ['admin', 'teacher', 'student'] },
  { id: 'attendance', label: 'Attendance', icon: ScanLine, badge: 'Live', roles: ['admin', 'teacher', 'student'] },
  { id: 'rooms', label: 'Timetable & Rooms', icon: CalendarClock, roles: ['admin', 'teacher', 'student'] },
  { id: 'notices', label: 'Notices', icon: Megaphone, roles: ['admin', 'teacher', 'student'] },
  { id: 'library', label: 'Library & Resources', icon: Library, roles: ['admin', 'teacher', 'student'] },
  { id: 'dbms', label: 'SQL Runner', icon: TerminalSquare, badge: 'Admin', roles: ['admin'] },
];

const ROLE_BADGE = {
  admin: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  teacher: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  student: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
};

export default function Layout({
  user,
  activeTab,
  onTabChange,
  onLogout,
  health,
  onRefresh,
  refreshing,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const dbConnected = Boolean(health?.database?.connected);

  const visibleItems = ALL_NAV_ITEMS.filter((item) => item.roles.includes(user?.role));
  const activeNav = visibleItems.find((item) => item.id === activeTab) || visibleItems[0];

  const handleSelect = (id) => {
    onTabChange(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 bg-slate-950 text-slate-100 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ width: '17rem' }}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Database className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white">SmartCampus</h1>
              <p className="text-[11px] text-slate-400 font-medium">Campus OS · PostgreSQL</p>
            </div>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Campus Modules
          </p>
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/40'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-slate-400'}`} />
                  {item.label}
                </span>
                {item.badge && (
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 m-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs space-y-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white truncate">{user?.full_name}</span>
              <span
                className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border ${
                  ROLE_BADGE[user?.role] || ROLE_BADGE.student
                }`}
              >
                {user?.role}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                dbConnected ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  dbConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {dbConnected ? 'PostgreSQL Online' : 'DB Offline'}
            </span>
            <button
              onClick={onLogout}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400 hover:text-rose-300"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 truncate">{activeNav?.label}</h2>
              <p className="text-xs text-slate-500 hidden sm:block">
                Smart Campus Management System · Role:{' '}
                <span className="capitalize font-semibold text-slate-700">{user?.role}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className={`hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
                dbConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${dbConnected ? 'bg-emerald-500' : 'bg-amber-500'}`}
              />
              {dbConnected ? 'PostgreSQL Live' : 'DB Connecting'}
            </div>
            <button
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
