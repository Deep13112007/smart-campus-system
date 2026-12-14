import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, CalendarClock, DoorOpen, Trash2, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { api } from '../api/client';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ROOM_TYPES = ['Lecture Hall', 'Lab', 'Seminar Room', 'Auditorium'];

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function RoomsTimetablePage({ user, refreshSignal, notify }) {
  const isAdmin = user?.role === 'admin';
  const canApprove = user?.role === 'admin' || user?.role === 'teacher';

  const [tab, setTab] = useState('bookings');
  const [rooms, setRooms] = useState([]);
  const [allRooms, setAllRooms] = useState([]);
  const [courses, setCourses] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dayFilter, setDayFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Booking Modal
  const [bookingModal, setBookingModal] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    room_id: '',
    title: '',
    purpose: '',
    booking_date: todayStr(),
    start_time: '16:00',
    end_time: '17:00',
  });
  const [clashWarning, setClashWarning] = useState('');

  // Timetable Modal
  const [ttModal, setTtModal] = useState(false);
  const [ttForm, setTtForm] = useState({
    course_id: '',
    room_id: '',
    day_of_week: 'Mon',
    start_time: '10:00',
    end_time: '11:30',
  });

  // Room Modal
  const [roomModal, setRoomModal] = useState(false);
  const [roomForm, setRoomForm] = useState({
    room_code: '',
    room_name: '',
    building: '',
    capacity: '60',
    room_type: 'Lecture Hall',
    amenities: '',
  });

  const [saving, setSaving] = useState(false);

  const loadMeta = useCallback(async () => {
    try {
      const [rRes, cRes] = await Promise.all([
        api.getRooms({ limit: 100 }),
        api.getCourses({ limit: 100 }),
      ]);
      setAllRooms(rRes.items || []);
      setCourses(cRes.items || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [notify]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'bookings') {
        const res = await api.getBookings({
          search,
          room_id: roomFilter,
          status: statusFilter,
          page,
          limit: 8,
        });
        setBookings(res.items || []);
        setPagination(res.pagination || null);
      } else if (tab === 'timetable') {
        const res = await api.getTimetable({
          search,
          room_id: roomFilter,
          day_of_week: dayFilter,
          page,
          limit: 12,
        });
        setTimetable(res.items || []);
        setPagination(res.pagination || null);
      } else {
        const res = await api.getRooms({
          search,
          room_type: typeFilter,
          page,
          limit: 9,
        });
        setRooms(res.items || []);
        setPagination(res.pagination || null);
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, search, roomFilter, statusFilter, dayFilter, typeFilter, page, notify]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta, refreshSignal]);

  useEffect(() => {
    const t = setTimeout(loadList, 160);
    return () => clearTimeout(t);
  }, [loadList, refreshSignal]);

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    setClashWarning('');
    if (!bookingForm.room_id || !bookingForm.title.trim() || bookingForm.start_time >= bookingForm.end_time) {
      setClashWarning('Select a room, title, and ensure start time is before end time.');
      return;
    }
    setSaving(true);
    try {
      await api.createBooking({
        ...bookingForm,
        room_id: Number(bookingForm.room_id),
      });
      notify('Room booking created!');
      setBookingModal(false);
      loadList();
    } catch (err) {
      setClashWarning(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleBookingStatus = async (id, status) => {
    try {
      await api.updateBookingStatus(id, status);
      notify(`Booking marked ${status}.`);
      loadList();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateTimetable = async (e) => {
    e.preventDefault();
    setClashWarning('');
    if (!ttForm.course_id || !ttForm.room_id || ttForm.start_time >= ttForm.end_time) {
      setClashWarning('Select course, room, and valid start/end times.');
      return;
    }
    setSaving(true);
    try {
      await api.createTimetableSlot({
        ...ttForm,
        course_id: Number(ttForm.course_id),
        room_id: Number(ttForm.room_id),
      });
      notify('Timetable slot added.');
      setTtModal(false);
      loadList();
    } catch (err) {
      setClashWarning(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createRoom({ ...roomForm, capacity: Number(roomForm.capacity) });
      notify('Room added.');
      setRoomModal(false);
      loadList();
      loadMeta();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl self-start">
          {[
            { id: 'bookings', label: 'Room Bookings' },
            { id: 'timetable', label: 'Weekly Timetable' },
            { id: 'rooms', label: 'Classrooms & Labs' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setPage(1);
                setSearch('');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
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
              placeholder="Search room, title, course, or building..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm"
            />
          </div>

          {tab !== 'rooms' && (
            <select
              value={roomFilter}
              onChange={(e) => {
                setRoomFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All Rooms</option>
              {allRooms.map((r) => (
                <option key={r.room_id} value={r.room_id}>
                  {r.room_code}
                </option>
              ))}
            </select>
          )}

          {tab === 'bookings' && (
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="Approved">Approved</option>
              <option value="Pending">Pending</option>
              <option value="Rejected">Rejected</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          )}

          {tab === 'timetable' && (
            <select
              value={dayFilter}
              onChange={(e) => {
                setDayFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All Days</option>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}

          {tab === 'rooms' && (
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All Types</option>
              {ROOM_TYPES.map((rt) => (
                <option key={rt} value={rt}>
                  {rt}
                </option>
              ))}
            </select>
          )}
        </div>

        {(tab === 'bookings' || (isAdmin && (tab === 'timetable' || tab === 'rooms'))) && (
          <button
            onClick={() => {
              setClashWarning('');
              if (tab === 'bookings') {
                setBookingForm({
                  room_id: allRooms[0]?.room_id ? String(allRooms[0].room_id) : '',
                  title: '',
                  purpose: '',
                  booking_date: todayStr(),
                  start_time: '16:00',
                  end_time: '17:00',
                });
                setBookingModal(true);
              } else if (tab === 'timetable') {
                setTtForm({
                  course_id: courses[0]?.course_id ? String(courses[0].course_id) : '',
                  room_id: allRooms[0]?.room_id ? String(allRooms[0].room_id) : '',
                  day_of_week: 'Mon',
                  start_time: '10:00',
                  end_time: '11:30',
                });
                setTtModal(true);
              } else {
                setRoomForm({
                  room_code: '',
                  room_name: '',
                  building: '',
                  capacity: '60',
                  room_type: 'Lecture Hall',
                  amenities: '',
                });
                setRoomModal(true);
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shrink-0"
          >
            <Plus className="w-4 h-4" />
            {tab === 'bookings' ? 'Book Room' : tab === 'timetable' ? 'Add Slot' : 'Add Room'}
          </button>
        )}
      </div>

      {/* Content */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading...</div>
        ) : tab === 'bookings' ? (
          bookings.length === 0 ? (
            <div className="p-12 text-center">
              <CalendarClock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No room bookings found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Date & Time</th>
                    <th className="px-5 py-3.5 font-semibold">Room</th>
                    <th className="px-5 py-3.5 font-semibold">Event / Purpose</th>
                    <th className="px-5 py-3.5 font-semibold">Booked By</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((b) => (
                    <tr key={b.booking_id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs">
                        <div className="font-bold text-slate-900">{b.booking_date}</div>
                        <div className="text-slate-500">
                          {b.start_time}–{b.end_time}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-mono text-xs font-bold text-indigo-700">{b.room_code}</div>
                        <div className="text-xs text-slate-500">{b.room_name}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{b.title}</div>
                        {b.purpose && <div className="text-xs text-slate-500">{b.purpose}</div>}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        {b.booked_by_name}{' '}
                        <span className="capitalize text-slate-400">({b.booked_by_role})</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            b.status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : b.status === 'Pending'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canApprove && b.status === 'Pending' && (
                            <>
                              <button
                                onClick={() => handleBookingStatus(b.booking_id, 'Approved')}
                                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                                title="Approve"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleBookingStatus(b.booking_id, 'Rejected')}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                title="Reject"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {(canApprove || b.booked_by_user_id === user?.user_id) &&
                            b.status !== 'Cancelled' && (
                              <button
                                onClick={() => handleBookingStatus(b.booking_id, 'Cancelled')}
                                className="px-2 py-1 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'timetable' ? (
          timetable.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400">No timetable slots found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Day & Time</th>
                    <th className="px-5 py-3.5 font-semibold">Course</th>
                    <th className="px-5 py-3.5 font-semibold">Room</th>
                    <th className="px-5 py-3.5 font-semibold">Instructor</th>
                    {isAdmin && <th className="px-5 py-3.5 font-semibold text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {timetable.map((slot) => (
                    <tr key={slot.timetable_id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold text-xs mr-2">
                          {slot.day_of_week}
                        </span>
                        <span className="font-mono text-xs text-slate-700">
                          {slot.start_time}–{slot.end_time}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {slot.course_code}
                        </span>{' '}
                        <span className="text-slate-600">{slot.course_name}</span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                        {slot.room_code} · {slot.room_name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{slot.faculty_name || 'TBA'}</td>
                      {isAdmin && (
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={async () => {
                              await api.deleteTimetableSlot(slot.timetable_id);
                              notify('Timetable slot removed.');
                              loadList();
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : rooms.length === 0 ? (
          <div className="p-12 text-center">
            <DoorOpen className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No rooms found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
            {rooms.map((r) => (
              <div key={r.room_id} className="rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700">
                    {r.room_code}
                  </span>
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {r.room_type}
                  </span>
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">{r.room_name}</h4>
                  <p className="text-xs text-slate-500">
                    {r.building} · Capacity: {r.capacity}
                  </p>
                </div>
                {r.amenities && <p className="text-xs text-slate-600">{r.amenities}</p>}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>{r.timetable_count} scheduled classes</span>
                  <span>{r.booking_count} bookings</span>
                </div>
              </div>
            ))}
          </div>
        )}
        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      {/* Book Room Modal */}
      <Modal
        open={bookingModal}
        onClose={() => setBookingModal(false)}
        title="Book Classroom or Lab"
        subtitle="Automatically checks existing bookings and weekly timetable for clashes"
      >
        <form onSubmit={handleCreateBooking} className="space-y-4">
          {clashWarning && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{clashWarning}</span>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Room *</label>
            <select
              required
              value={bookingForm.room_id}
              onChange={(e) => setBookingForm({ ...bookingForm, room_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {allRooms.map((r) => (
                <option key={r.room_id} value={r.room_id}>
                  {r.room_code} — {r.room_name} (Cap: {r.capacity})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Event / Session Title *</label>
            <input
              type="text"
              required
              value={bookingForm.title}
              onChange={(e) => setBookingForm({ ...bookingForm, title: e.target.value })}
              placeholder="e.g. Robotics Team Review"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={bookingForm.booking_date}
                onChange={(e) => setBookingForm({ ...bookingForm, booking_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start *</label>
              <input
                type="time"
                required
                value={bookingForm.start_time}
                onChange={(e) => setBookingForm({ ...bookingForm, start_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End *</label>
              <input
                type="time"
                required
                value={bookingForm.end_time}
                onChange={(e) => setBookingForm({ ...bookingForm, end_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Purpose / Notes</label>
            <input
              type="text"
              value={bookingForm.purpose}
              onChange={(e) => setBookingForm({ ...bookingForm, purpose: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBookingModal(false)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white"
            >
              {saving ? 'Checking & Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Timetable Modal */}
      <Modal
        open={ttModal}
        onClose={() => setTtModal(false)}
        title="Add Timetable Slot"
        subtitle="Enforces room and teacher clash detection"
      >
        <form onSubmit={handleCreateTimetable} className="space-y-4">
          {clashWarning && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
              {clashWarning}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Course *</label>
            <select
              required
              value={ttForm.course_id}
              onChange={(e) => setTtForm({ ...ttForm, course_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_code} — {c.course_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Room *</label>
            <select
              required
              value={ttForm.room_id}
              onChange={(e) => setTtForm({ ...ttForm, room_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {allRooms.map((r) => (
                <option key={r.room_id} value={r.room_id}>
                  {r.room_code} — {r.room_name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Day *</label>
              <select
                value={ttForm.day_of_week}
                onChange={(e) => setTtForm({ ...ttForm, day_of_week: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start *</label>
              <input
                type="time"
                required
                value={ttForm.start_time}
                onChange={(e) => setTtForm({ ...ttForm, start_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End *</label>
              <input
                type="time"
                required
                value={ttForm.end_time}
                onChange={(e) => setTtForm({ ...ttForm, end_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTtModal(false)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white"
            >
              {saving ? 'Saving...' : 'Save Slot'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Room Modal */}
      <Modal open={roomModal} onClose={() => setRoomModal(false)} title="Add Classroom / Lab">
        <form onSubmit={handleCreateRoom} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Room Code *</label>
              <input
                type="text"
                required
                value={roomForm.room_code}
                onChange={(e) => setRoomForm({ ...roomForm, room_code: e.target.value })}
                placeholder="LH-202"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type *</label>
              <select
                value={roomForm.room_type}
                onChange={(e) => setRoomForm({ ...roomForm, room_type: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {ROOM_TYPES.map((rt) => (
                  <option key={rt} value={rt}>
                    {rt}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Room Name *</label>
            <input
              type="text"
              required
              value={roomForm.room_name}
              onChange={(e) => setRoomForm({ ...roomForm, room_name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Building *</label>
              <input
                type="text"
                required
                value={roomForm.building}
                onChange={(e) => setRoomForm({ ...roomForm, building: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Capacity *</label>
              <input
                type="number"
                min="1"
                required
                value={roomForm.capacity}
                onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Amenities</label>
            <input
              type="text"
              value={roomForm.amenities}
              onChange={(e) => setRoomForm({ ...roomForm, amenities: e.target.value })}
              placeholder="Projector, Smart Board, AC"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRoomModal(false)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white"
            >
              {saving ? 'Saving...' : 'Create Room'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
