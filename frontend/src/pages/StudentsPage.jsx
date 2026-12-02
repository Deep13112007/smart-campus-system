import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  QrCode,
  CreditCard,
  Copy,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';

const EMPTY_FORM = {
  enrollment_no: '',
  full_name: '',
  email: '',
  semester: '1',
  dept_id: '',
  rfid_uid: '',
};

export default function StudentsPage({ refreshSignal, notify }) {
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [semFilter, setSemFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [badgeStudent, setBadgeStudent] = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [studs, depts] = await Promise.all([
        api.getStudents({ search, dept_id: deptFilter, semester: semFilter }),
        api.getDepartments(),
      ]);
      setStudents(studs);
      setDepartments(depts);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter, semFilter, notify]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll, refreshSignal]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      dept_id: departments[0]?.dept_id ? String(departments[0].dept_id) : '',
    });
    setModalOpen(true);
  };

  const openEdit = (student) => {
    setEditing(student);
    setForm({
      enrollment_no: student.enrollment_no || '',
      full_name: student.full_name || '',
      email: student.email || '',
      semester: student.semester ? String(student.semester) : '1',
      dept_id: student.dept_id ? String(student.dept_id) : '',
      rfid_uid: student.rfid_uid || '',
    });
    setModalOpen(true);
  };

  const generateRfid = () => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const hex = Math.random().toString(16).substring(2, 4).toUpperCase();
    setForm((prev) => ({ ...prev, rfid_uid: `RFID-${hex}${rand}` }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        semester: Number(form.semester),
        dept_id: form.dept_id ? Number(form.dept_id) : null,
      };
      if (editing) {
        await api.updateStudent(editing.student_id, payload);
        notify('Student record updated in Oracle DB.');
      } else {
        await api.createStudent(payload);
        notify('New student added with RFID UID.');
      }
      setModalOpen(false);
      fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteStudent(deleteTarget.student_id);
      notify(`Deleted student ${deleteTarget.full_name}.`);
      setDeleteTarget(null);
      fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const copyText = (val, label) => {
    if (!val) return;
    navigator.clipboard?.writeText(val);
    notify(`${label} copied: ${val}`, 'info');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, enrollment no, RFID..."
              className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.dept_id} value={d.dept_id}>
                {d.dept_name}
              </option>
            ))}
          </select>

          <select
            value={semFilter}
            onChange={(e) => setSemFilter(e.target.value)}
            className="px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          >
            <option value="">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Student
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Enrollment No</th>
                <th className="px-5 py-3.5 font-semibold">Student</th>
                <th className="px-5 py-3.5 font-semibold">Department</th>
                <th className="px-5 py-3.5 font-semibold">Sem</th>
                <th className="px-5 py-3.5 font-semibold">RFID UID</th>
                <th className="px-5 py-3.5 font-semibold">Courses</th>
                <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    Loading students from Oracle...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    No students match the current filter.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.student_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                      {s.enrollment_no}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{s.full_name}</div>
                      <div className="text-xs text-slate-500">{s.email}</div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{s.dept_name || 'Unassigned'}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                        Sem {s.semester ?? '—'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {s.rfid_uid ? (
                        <button
                          onClick={() => copyText(s.rfid_uid, 'RFID UID')}
                          title="Copy RFID UID"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-xs hover:bg-emerald-100 transition-colors"
                        >
                          <CreditCard className="w-3 h-3" />
                          {s.rfid_uid}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Not issued</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-slate-700 font-medium">
                      {s.enrolled_courses || 0}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setBadgeStudent(s)}
                          title="View Smart ID / QR Badge"
                          className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(s)}
                          title="Edit Student"
                          className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(s)}
                          title="Delete Student"
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Student Record' : 'Register New Student'}
        subtitle="Stored directly in Oracle table: STUDENTS"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Enrollment No *
              </label>
              <input
                type="text"
                required
                value={form.enrollment_no}
                onChange={(e) => setForm({ ...form, enrollment_no: e.target.value })}
                placeholder="SC2026CSE010"
                className="w-full px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Semester (1–8) *
              </label>
              <select
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                  <option key={sem} value={sem}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="e.g. Priya Nair"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="priya.nair@student.smartcampus.edu"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={form.dept_id}
                onChange={(e) => setForm({ ...form, dept_id: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d.dept_id} value={d.dept_id}>
                    {d.dept_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">RFID Card UID</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={form.rfid_uid}
                  onChange={(e) => setForm({ ...form, rfid_uid: e.target.value })}
                  placeholder="RFID-A1009"
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
                <button
                  type="button"
                  onClick={generateRfid}
                  title="Auto-generate RFID UID"
                  className="px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                >
                  <Sparkles className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editing ? 'Update Student' : 'Create Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Digital Smart Card / QR Preview Modal */}
      <Modal
        open={Boolean(badgeStudent)}
        onClose={() => setBadgeStudent(null)}
        title="Smart Campus Digital ID"
        subtitle="Use Enrollment No or RFID UID in the Attendance Simulator"
        maxWidth="max-w-sm"
      >
        {badgeStudent && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 text-white shadow-xl">
              <div className="flex items-center justify-between text-xs text-indigo-300 font-semibold uppercase tracking-wider">
                <span>SmartCampus ID</span>
                <span>Sem {badgeStudent.semester || '—'}</span>
              </div>
              <div className="mt-4">
                <h4 className="text-lg font-bold">{badgeStudent.full_name}</h4>
                <p className="text-xs text-slate-300 mt-0.5">{badgeStudent.dept_name || 'General'}</p>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 text-xs bg-white/10 rounded-xl p-3">
                <div>
                  <div className="text-slate-400">Enrollment No (QR)</div>
                  <div className="font-mono font-semibold text-white mt-0.5">
                    {badgeStudent.enrollment_no}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">RFID Tag UID</div>
                  <div className="font-mono font-semibold text-emerald-300 mt-0.5">
                    {badgeStudent.rfid_uid || 'N/A'}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => copyText(badgeStudent.enrollment_no, 'QR Enrollment No')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="w-3.5 h-3.5" /> Copy QR Code
              </button>
              {badgeStudent.rfid_uid && (
                <button
                  onClick={() => copyText(badgeStudent.rfid_uid, 'RFID UID')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy RFID UID
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Student"
        message={`Are you sure you want to delete "${deleteTarget?.full_name}" (${deleteTarget?.enrollment_no})? Their enrollments and attendance records will cascade-delete in Oracle.`}
      />
    </div>
  );
}
