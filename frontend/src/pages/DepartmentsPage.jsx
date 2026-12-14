import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Pencil, Trash2, Building2 } from 'lucide-react';
import { api } from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';

export default function DepartmentsPage({ user, refreshSignal, notify }) {
  const isAdmin = user?.role === 'admin';
  const [departments, setDepartments] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ dept_code: '', dept_name: '', hod_name: '' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDepartments({ search, page, limit: 9 });
      setDepartments(res.items || []);
      setPagination(res.pagination || null);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, page, notify]);

  useEffect(() => {
    const t = setTimeout(loadData, 180);
    return () => clearTimeout(t);
  }, [loadData, refreshSignal]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.dept_code.trim() || !form.dept_name.trim()) {
      notify('Department code and name are required.', 'error');
      return;
    }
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
      await api.deleteDepartment(deleteTarget.dept_id);
      notify(`Deleted department ${deleteTarget.dept_name}.`);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search departments by code, name, or HOD..."
            className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm"
          />
        </div>
        {isAdmin && (
          <button
            onClick={() => {
              setEditing(null);
              setForm({ dept_code: '', dept_name: '', hod_name: '' });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Department
          </button>
        )}
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-400 bg-white rounded-2xl border border-slate-200">
          Loading departments...
        </div>
      ) : departments.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
          <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No departments found</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
            {departments.map((d) => (
              <div
                key={d.dept_id}
                className="rounded-2xl border border-slate-200 p-5 hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700">
                      {d.dept_code}
                    </span>
                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditing(d);
                            setForm({
                              dept_code: d.dept_code || '',
                              dept_name: d.dept_name || '',
                              hod_name: d.hod_name || '',
                            });
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(d)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-3">{d.dept_name}</h3>
                  <p className="text-xs text-slate-500 mt-1">HOD: {d.hod_name || 'Not Assigned'}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
                  <div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums">{d.student_count}</div>
                    <div className="text-[11px] text-slate-500">Students</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums">{d.faculty_count}</div>
                    <div className="text-[11px] text-slate-500">Teachers</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums">{d.course_count}</div>
                    <div className="text-[11px] text-slate-500">Courses</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Department' : 'Add Department'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
              <input
                type="text"
                required
                value={form.dept_code}
                onChange={(e) => setForm({ ...form, dept_code: e.target.value })}
                placeholder="CSE"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department Name *</label>
              <input
                type="text"
                required
                value={form.dept_name}
                onChange={(e) => setForm({ ...form, dept_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Head of Department</label>
            <input
              type="text"
              value={form.hod_name}
              onChange={(e) => setForm({ ...form, hod_name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Department'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Delete "${deleteTarget?.dept_name}"? Courses belonging to this department will also be removed.`}
      />
    </div>
  );
}
