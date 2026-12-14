import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Library, RotateCcw, BookPlus, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';

const CATEGORIES = ['Book', 'Journal', 'Lab Kit', 'Equipment'];

export default function LibraryPage({ user, refreshSignal, notify }) {
  const isAdmin = user?.role === 'admin';
  const canIssueForOthers = user?.role === 'admin' || user?.role === 'teacher';

  const [tab, setTab] = useState('catalog');
  const [resources, setResources] = useState([]);
  const [loans, setLoans] = useState([]);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [availOnly, setAvailOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [resModal, setResModal] = useState(false);
  const [resForm, setResForm] = useState({
    code: '',
    title: '',
    author_or_vendor: '',
    category: 'Book',
    location_shelf: '',
    total_copies: '5',
  });

  const [borrowModal, setBorrowModal] = useState(null);
  const [borrowUserId, setBorrowUserId] = useState('');
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'catalog') {
        const res = await api.getResources({
          search,
          category: catFilter,
          available_only: availOnly ? 'true' : '',
          page,
          limit: 9,
        });
        setResources(res.items || []);
        setPagination(res.pagination || null);
      } else {
        const res = await api.getLoans({
          search,
          status: statusFilter,
          page,
          limit: 10,
        });
        setLoans(res.items || []);
        setPagination(res.pagination || null);
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, search, catFilter, availOnly, statusFilter, page, notify]);

  useEffect(() => {
    if (canIssueForOthers) {
      api
        .getUsers({ limit: 100 })
        .then((res) => setUsers(res.items || []))
        .catch(() => {});
    }
  }, [canIssueForOthers]);

  useEffect(() => {
    const t = setTimeout(loadList, 160);
    return () => clearTimeout(t);
  }, [loadList, refreshSignal]);

  const handleSaveResource = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createResource({ ...resForm, total_copies: Number(resForm.total_copies) });
      notify('Resource added to library.');
      setResModal(false);
      loadList();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleBorrow = async (resource) => {
    if (canIssueForOthers && users.length > 0) {
      setBorrowModal(resource);
      setBorrowUserId(String(user.user_id));
      return;
    }
    try {
      await api.issueLoan({ resource_id: resource.resource_id });
      notify(`Borrowed "${resource.title}".`);
      loadList();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const confirmIssueModal = async (e) => {
    e.preventDefault();
    if (!borrowModal) return;
    setSaving(true);
    try {
      await api.issueLoan({
        resource_id: borrowModal.resource_id,
        borrower_user_id: Number(borrowUserId),
      });
      notify(`Issued "${borrowModal.title}".`);
      setBorrowModal(null);
      loadList();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReturn = async (loanId) => {
    try {
      await api.returnLoan(loanId);
      notify('Resource returned.');
      loadList();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl self-start">
          <button
            onClick={() => {
              setTab('catalog');
              setPage(1);
              setSearch('');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold ${
              tab === 'catalog' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Resource Catalog
          </button>
          <button
            onClick={() => {
              setTab('loans');
              setPage(1);
              setSearch('');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold ${
              tab === 'loans' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {user?.role === 'student' ? 'My Borrowed Items' : 'Issued & Returned Loans'}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 flex-1 lg:max-w-2xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, code, author, or borrower..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm"
            />
          </div>

          {tab === 'catalog' ? (
            <>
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
                  checked={availOnly}
                  onChange={(e) => {
                    setAvailOnly(e.target.checked);
                    setPage(1);
                  }}
                />
                Available Only
              </label>
            </>
          ) : (
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="Borrowed">Borrowed</option>
              <option value="Returned">Returned</option>
            </select>
          )}
        </div>

        {isAdmin && tab === 'catalog' && (
          <button
            onClick={() => {
              setResForm({
                code: '',
                title: '',
                author_or_vendor: '',
                category: 'Book',
                location_shelf: '',
                total_copies: '5',
              });
              setResModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Resource
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading library...</div>
        ) : tab === 'catalog' ? (
          resources.length === 0 ? (
            <div className="p-12 text-center">
              <Library className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No library resources match</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
              {resources.map((r) => (
                <div
                  key={r.resource_id}
                  className="rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700">
                        {r.code}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {r.category}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 pt-1">{r.title}</h4>
                    <p className="text-xs text-slate-500">{r.author_or_vendor}</p>
                    {r.location_shelf && (
                      <p className="text-[11px] text-slate-400">Shelf: {r.location_shelf}</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        r.available_copies > 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {r.available_copies} / {r.total_copies} available
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        disabled={r.available_copies <= 0}
                        onClick={() => handleBorrow(r)}
                        className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                      >
                        <BookPlus className="w-3.5 h-3.5" />
                        {canIssueForOthers ? 'Issue' : 'Borrow'}
                      </button>
                      {isAdmin && (
                        <button
                          onClick={async () => {
                            await api.deleteResource(r.resource_id);
                            notify('Resource removed.');
                            loadList();
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : loans.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">No loan records found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Resource</th>
                  <th className="px-5 py-3.5 font-semibold">Borrower</th>
                  <th className="px-5 py-3.5 font-semibold">Issued / Due</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loans.map((l) => (
                  <tr key={l.loan_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-mono text-xs font-bold text-indigo-700">{l.resource_code}</div>
                      <div className="font-semibold text-slate-900">{l.resource_title}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-800">{l.borrower_name}</div>
                      <div className="text-xs text-slate-500 capitalize">{l.borrower_role}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                      <div>Out: {l.issued_date}</div>
                      <div>Due: {l.due_date}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          l.status === 'Returned'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {l.status !== 'Returned' && (
                        <button
                          onClick={() => handleReturn(l.loan_id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Return
                        </button>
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

      <Modal open={resModal} onClose={() => setResModal(false)} title="Add Library / Lab Resource">
        <form onSubmit={handleSaveResource} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
              <input
                type="text"
                required
                value={resForm.code}
                onChange={(e) => setResForm({ ...resForm, code: e.target.value })}
                placeholder="BK-101"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={resForm.category}
                onChange={(e) => setResForm({ ...resForm, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={resForm.title}
              onChange={(e) => setResForm({ ...resForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Author / Vendor *</label>
            <input
              type="text"
              required
              value={resForm.author_or_vendor}
              onChange={(e) => setResForm({ ...resForm, author_or_vendor: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shelf / Location</label>
              <input
                type="text"
                value={resForm.location_shelf}
                onChange={(e) => setResForm({ ...resForm, location_shelf: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Copies *</label>
              <input
                type="number"
                min="1"
                required
                value={resForm.total_copies}
                onChange={(e) => setResForm({ ...resForm, total_copies: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setResModal(false)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white"
            >
              {saving ? 'Saving...' : 'Add Resource'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(borrowModal)}
        onClose={() => setBorrowModal(null)}
        title="Issue Resource"
        subtitle={borrowModal?.title}
      >
        <form onSubmit={confirmIssueModal} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Borrower Account</label>
            <select
              value={borrowUserId}
              onChange={(e) => setBorrowUserId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {users.map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.full_name} ({u.role}) — {u.email}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBorrowModal(null)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white"
            >
              {saving ? 'Issuing...' : 'Confirm Issue'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
