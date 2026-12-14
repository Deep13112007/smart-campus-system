import React, { useState } from 'react';
import { Database, Lock, Mail, UserPlus, LogIn, ShieldCheck, GraduationCap, Users } from 'lucide-react';
import { api } from '../api/client';

const DEMO_ACCOUNTS = [
  {
    role: 'Admin',
    email: 'admin@smartcampus.edu',
    password: 'Admin@123',
    icon: ShieldCheck,
    color: 'border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/70 text-indigo-800',
  },
  {
    role: 'Teacher',
    email: 'teacher@smartcampus.edu',
    password: 'Teacher@123',
    icon: Users,
    color: 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800',
  },
  {
    role: 'Student',
    email: 'student@smartcampus.edu',
    password: 'Student@123',
    icon: GraduationCap,
    color: 'border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 text-amber-800',
  },
];

export default function LoginPage({ onAuthSuccess }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('admin@smartcampus.edu');
  const [password, setPassword] = useState('Admin@123');
  const [fullName, setFullName] = useState('');
  const [enrollmentNo, setEnrollmentNo] = useState('');
  const [semester, setSemester] = useState('1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'register' && !fullName.trim()) {
      setError('Full name is required to register.');
      return;
    }

    setLoading(true);
    try {
      const data =
        mode === 'login'
          ? await api.login({ email: email.trim(), password })
          : await api.register({
              full_name: fullName.trim(),
              email: email.trim(),
              password,
              enrollment_no: enrollmentNo.trim() || undefined,
              semester: Number(semester),
            });
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demo) => {
    setMode('login');
    setEmail(demo.email);
    setPassword(demo.password);
    setError('');
    setLoading(true);
    try {
      const data = await api.login({ email: demo.email, password: demo.password });
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden shadow-2xl border border-slate-800 bg-white">
        {/* Left Branding & Demo Credentials Panel */}
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-7 sm:p-9 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                <Database className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">SmartCampus OS</h1>
                <p className="text-xs text-indigo-200/80">Unified Academic & Resource Platform</p>
              </div>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold leading-tight pt-2">
              Manage students, classes, rooms, attendance & grades in one place.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Role-based access for Administrators, Teachers, and Students backed by normalized PostgreSQL, clash-checked room scheduling, and live analytics.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-300">
              One-Click Demo Logins
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((demo) => {
                const Icon = demo.icon;
                return (
                  <button
                    key={demo.role}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin(demo)}
                    className="w-full flex items-center justify-between gap-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3.5 py-2.5 text-left transition-colors disabled:opacity-50"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-indigo-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white">{demo.role} Demo</div>
                        <div className="text-[11px] font-mono text-slate-300 truncate">
                          {demo.email} · {demo.password}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-indigo-200 shrink-0">
                      Sign in →
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 sm:p-9 flex flex-col justify-center">
          <div className="flex rounded-xl bg-slate-100 p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setEmail('');
                setPassword('');
                setError('');
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Student Register
            </button>
          </div>

          <h3 className="text-xl font-bold text-slate-900">
            {mode === 'login' ? 'Welcome back' : 'Create Student Account'}
          </h3>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            {mode === 'login'
              ? 'Enter your campus credentials or pick a demo role on the left.'
              : 'Register as a student to view your attendance, timetable, and grades.'}
          </p>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Riya Sharma"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Enrollment No
                    </label>
                    <input
                      type="text"
                      value={enrollmentNo}
                      onChange={(e) => setEnrollmentNo(e.target.value)}
                      placeholder="CS2026001"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={s}>
                          Sem {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Campus Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@smartcampus.edu"
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-sm"
            >
              {loading
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign In to SmartCampus'
                : 'Create Account & Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
