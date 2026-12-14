import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Pin, Trash2, Pencil, Megaphone } from 'lucide-react';
import { api } from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';

const CATEGORIES = ['Academic', 'Exam', 'Event', 'Urgent', 'General'];
const TARGETS = ['all', 'student', 'teacher'];

const CATEGORY_STYLE = {
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200',
  Exam: 'bg-amber-50 text-amber-700 border-amber-200',
  Academic: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Event: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  General: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function NoticesPage({ user, refreshSignal, notify }) {
  const canPost = user?.role === 'admin' || user?.role === 'teacher';
  const [notices, setNotices] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'General',
    target_role: 'all',
    is_pinned: false,
    expires_at: '',
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadNotices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getNotices({
        search,
        category: catFilter,
        pinned_only: pinnedOnly ? 'true' : '',
        page,
        limit: 8,
      });
      setNotices(res.items || []);
      setPagination(res.pagination || null);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, catFilter, pinnedOnly, page, notify]);

  useEffect(() => {
    const t = setTimeout(loadNotices, 160);
    return () => clearTimeout(t);
  }, [loadNotices, refreshSignal]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      notify('Title and content are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, expires_at: form.expires_at || null };
      if (editing) {
        await api.updateNotice(editing.notice_id, payload);
        notify('Notice updated.');
      } else {
        await api.createNotice(payload);
        notify('Notice published.');
      }
      setModalOpen(false);
      loadNotices();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePinToggle = async (id) => {
    try {
      await api.togglePinNotice(id);
      loadNotices();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteNotice(deleteTarget.notice_id);
      notify('Notice deleted.');
      setDeleteTarget(null);
      loadNotices();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search announcements by title or keyword..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={pinnedOnly}
              onChange={(e) => {
                setPinnedOnly(e.target.checked);
                setPage(1);
              }}
            />
            Pinned Only
          </label>
        </div>

        {canPost && (
          <button
            onClick={() => {
              setEditing(null);
              setForm({
                title: '',
                content: '',
                category: 'General',
                target_role: 'all',
                is_pinned: false,
                expires_at: '',
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shrink-0"
          >
            <Plus className="w-4 h-4" />
            Post Notice
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading notices...</div>
        ) : notices.length === 0 ? (
          <div className="p-12 text-center">
            <Megaphone className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No announcements match your search</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notices.map((n) => (
              <div key={n.notice_id} className="p-5 hover:bg-slate-50/50 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          CATEGORY_STYLE[n.category] || CATEGORY_STYLE.General
                        }`}
                      >
                        {n.category}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 capitalize">
                        Audience: {n.target_role}
                      </span>
                      {n.is_pinned && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                          <Pin className="w-3 h-3" /> Pinned
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{n.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{n.content}</p>
                    <p className="text-xs text-slate-400 pt-1">
                      Posted by {n.author_name} · {n.created_at_fmt || ''}
                      {n.expires_at ? ` · Valid until ${n.expires_at}` : ''}
                    </p>
                  </div>

                  {canPost && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handlePinToggle(n.notice_id)}
                        className={`p-2 rounded-lg transition-colors ${
                          n.is_pinned
                            ? 'text-amber-600 bg-amber-50'
                            : 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                        }`}
                        title="Toggle Pin"
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setEditing(n);
                          setForm({
                            title: n.title,
                            content: n.content,
                            category: n.category,
                            target_role: n.target_role,
                            is_pinned: Boolean(n.is_pinned),
                            expires_at: n.expires_at || '',
                          });
                          setModalOpen(true);
                        }}
                        className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(n)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Notice' : 'Post New Notice'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Audience</label>
              <select
                value={form.target_role}
                onChange={(e) => setForm({ ...form, target_role: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {TARGETS.map((t) => (
                  <option key={t} value={t}>
                    {t === 'all' ? 'Everyone' : t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Content *</label>
            <textarea
              rows={4}
              required
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.is_pinned}
                onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
              />
              Pin notice to top
            </label>
            <input
              type="date"
              value={form.expires_at}
              onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white"
            >
              {saving ? 'Publishing...' : 'Save Notice'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Delete notice "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
