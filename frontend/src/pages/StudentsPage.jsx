import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Pencil, Trash2, QrCode, GraduationCap } from 'lucide-react';
import { api } from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';

const EMPTY_FORM = {
  enrollment_no: '',
  full_name: '',
  email: '',
  phone: '',
  semester: '1',
  dept_id: '',
  rfid_uid: '',
};

export default function StudentsPage({ user, refreshSignal, notify }) {
  const isAdmin = user?.role === 'admin';
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [semFilter, setSemFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [qrStudent, setQrStudent] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, deptRes] = await Promise.all([
        api.getStudents({ search, dept_id: deptFilter, semester: semFilter, page, limit: 8 }),
        api.getDepartments({ limit: 100 }),
      ]);
      setStudents(stuRes.items || []);
      setPagination(stuRes.pagination || null);
      setDepartments(deptRes.items || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter, semFilter, page, notify]);

  useEffect(() => {
    const timer = setTimeout(loadData, 180);
    return () => clearTimeout(timer);
  }, [loadData, refreshSignal]);

  const openAdd = () => {
    setEditingStudent(null);
    setForm({ ...EMPTY_FORM, dept_id: departments[0]?.dept_id ? String(departments[0].dept_id) : '' });
    setModalOpen(true);
  };

  const openEdit = (stu) => {
    setEditingStudent(stu);
    setForm({
      enrollment_no: stu.enrollment_no || '',
      full_name: stu.full_name || '',
      email: stu.email || '',
      phone: stu.phone || '',
      semester: stu.semester ? String(stu.semester) : '1',
      dept_id: stu.dept_id ? String(stu.dept_id) : '',
      rfid_uid: stu.rfid_uid || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.enrollment_no.trim() || !form.full_name.trim() || !form.email.trim()) {
      notify('Enrollment No, Full Name, and Email are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, semester: Number(form.semester), dept_id: form.dept_id ? Number(form.dept_id) : null };
      if (editingStudent) {
        await api.updateStudent(editingStudent.student_id, payload);
        notify('Student updated successfully.');
      } else {
        await api.createStudent(payload);
        notify('Student added successfully.');
      }
      setModalOpen(false);
      loadData();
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
      loadData();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, enrollment no, email, or RFID..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
            onChange={(e) => {
              setSemFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>
                Sem {s}
              </option>
            ))}
          </select>
        </div>

        {isAdmin && (
          <button
            onClick={openAdd}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Student
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading students...</div>
        ) : students.length === 0 ? (
          <div className="p-12 text-center">
            <GraduationCap className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No students match your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Enrollment</th>
                  <th className="px-5 py-3.5 font-semibold">Student</th>
                  <th className="px-5 py-3.5 font-semibold">Department</th>
                  <th className="px-5 py-3.5 font-semibold">Sem</th>
                  <th className="px-5 py-3.5 font-semibold">RFID / ID</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.student_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-indigo-700">
                      {s.enrollment_no}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{s.full_name}</div>
                      <div className="text-xs text-slate-500">{s.email}</div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{s.dept_name || 'Unassigned'}</td>
                    <td className="px-5 py-3.5 tabular-nums">Sem {s.semester}</td>
                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => setQrStudent(s)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-xs font-mono text-slate-700 hover:text-indigo-700"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        {s.rfid_uid || 'Digital ID'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {isAdmin ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(s)}
                            className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                            title="Edit student"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(s)}
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete student"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      {/* Add/Edit Student Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStudent ? 'Edit Student' : 'Add New Student'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Enrollment No *</label>
              <input
                type="text"
                required
                value={form.enrollment_no}
                onChange={(e) => setForm({ ...form, enrollment_no: e.target.value })}
                placeholder="CS2026001"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">RFID UID</label>
              <input
                type="text"
                value={form.rfid_uid}
                onChange={(e) => setForm({ ...form, rfid_uid: e.target.value })}
                placeholder="RFID-1011"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={form.dept_id}
                onChange={(e) => setForm({ ...form, dept_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {departments.map((d) => (
                  <option key={d.dept_id} value={d.dept_id}>
                    {d.dept_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester *</label>
              <select
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingStudent ? 'Update Student' : 'Create Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Digital ID Modal */}
      <Modal
        open={Boolean(qrStudent)}
        onClose={() => setQrStudent(null)}
        title="Smart Campus Digital ID Card"
        maxWidth="max-w-sm"
      >
        {qrStudent && (
          <div className="rounded-2xl bg-slate-950 text-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-indigo-400">
                SmartCampus ID
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-600/30 text-indigo-200">
                Sem {qrStudent.semester}
              </span>
            </div>
            <div>
              <h4 className="text-lg font-bold">{qrStudent.full_name}</h4>
              <p className="text-xs text-slate-400">{qrStudent.dept_name || 'Campus Student'}</p>
            </div>
            <div className="rounded-xl bg-white text-slate-900 p-4 text-center space-y-1">
              <QrCode className="w-16 h-16 mx-auto text-slate-900" />
              <div className="font-mono text-sm font-bold">{qrStudent.enrollment_no}</div>
              <div className="font-mono text-xs text-slate-500">
                RFID: {qrStudent.rfid_uid || 'N/A'}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Delete student "${deleteTarget?.full_name}" (${deleteTarget?.enrollment_no})? This also removes their attendance & enrollment records.`}
      />
    </div>
  );
}
