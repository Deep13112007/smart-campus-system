import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Building2, UserCheck } from 'lucide-react';
import { api } from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';

export default function DepartmentsPage({ refreshSignal, notify }) {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ dept_name: '', hod_name: '' });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.getDepartments();
      setDepartments(list);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments, refreshSignal]);

  const openCreate = () => {
    setEditing(null);
    setForm({ dept_name: '', hod_name: '' });
    setModalOpen(true);
  };

  const openEdit = (dept) => {
    setEditing(dept);
    setForm({ dept_name: dept.dept_name || '', hod_name: dept.hod_name || '' });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.updateDepartment(editing.dept_id, form);
        notify('Department updated.');
      } else {
        await api.createDepartment(form);
        notify('Department created.');
      }
      setModalOpen(false);
      fetchDepartments();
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
      await api.deleteDepartment(deleteTarget.dept_id);
      notify(`Deleted ${deleteTarget.dept_name}.`);
      setDeleteTarget(null);
      fetchDepartments();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Academic Departments</h3>
          <p className="text-xs text-slate-500">
            Manage campus departments and Head of Department (HOD) assignments
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Department
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-slate-400">
          Loading departments...
        </div>
      ) : departments.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-slate-400">
          No departments created yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {departments.map((d) => (
            <div
              key={d.dept_id}
              className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(d)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                      title="Edit Department"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(d)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete Department"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <h4 className="text-base font-bold text-slate-900 mt-4">{d.dept_name}</h4>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                  HOD: <span className="font-medium text-slate-700">{d.hod_name || 'Unassigned'}</span>
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-slate-100 text-center">
                <div className="rounded-xl bg-slate-50 py-2">
                  <div className="text-base font-bold text-slate-900 tabular-nums">
                    {d.student_count || 0}
                  </div>
                  <div className="text-[11px] text-slate-500">Students</div>
                </div>
                <div className="rounded-xl bg-slate-50 py-2">
                  <div className="text-base font-bold text-slate-900 tabular-nums">
                    {d.faculty_count || 0}
                  </div>
                  <div className="text-[11px] text-slate-500">Faculty</div>
                </div>
                <div className="rounded-xl bg-slate-50 py-2">
                  <div className="text-base font-bold text-slate-900 tabular-nums">
                    {d.course_count || 0}
                  </div>
                  <div className="text-[11px] text-slate-500">Courses</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Department' : 'Create Department'}
        subtitle="Stored in Oracle table: DEPARTMENTS"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department Name *
            </label>
            <input
              type="text"
              required
              value={form.dept_name}
              onChange={(e) => setForm({ ...form, dept_name: e.target.value })}
              placeholder="e.g. Civil Engineering"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">HOD Name</label>
            <input
              type="text"
              value={form.hod_name}
              onChange={(e) => setForm({ ...form, hod_name: e.target.value })}
              placeholder="e.g. Dr. Ramesh Menon"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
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
              {saving ? 'Saving...' : editing ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Department"
        message={`Deleting "${deleteTarget?.dept_name}" will cascade-delete its courses and set dept_id to NULL on linked students and faculty.`}
      />
    </div>
  );
}
