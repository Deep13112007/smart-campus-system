const { query } = require('../config/db');
const { asyncHandler, httpError } = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const {
  isValidTimeHHMM,
  isValidDateYYYYMMDD,
  requirePositiveInt,
} = require('../utils/validation');

const VALID_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const VALID_ROOM_TYPES = ['Lecture Hall', 'Lab', 'Seminar Room', 'Auditorium'];
const VALID_BOOKING_STATUSES = ['Approved', 'Pending', 'Rejected', 'Cancelled'];
const JS_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dayOfWeekFromDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return JS_DAY_NAMES[dt.getUTCDay()];
}

// ==========================================
// ROOMS CRUD
// ==========================================
exports.listRooms = asyncHandler(async (req, res) => {
  const { search, room_type, building } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 12);
  const conditions = [];
  const params = [];

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(r.room_code) LIKE $${params.length} OR LOWER(r.room_name) LIKE $${params.length} OR LOWER(r.building) LIKE $${params.length})`
    );
  }
  if (room_type && VALID_ROOM_TYPES.includes(room_type)) {
    params.push(room_type);
    conditions.push(`r.room_type = $${params.length}`);
  }
  if (building && building.trim()) {
    params.push(building.trim().toLowerCase());
    conditions.push(`LOWER(r.building) = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM rooms r ${whereClause}`, params);

  params.push(limit, offset);
  const result = await query(
    `SELECT
       r.room_id,
       r.room_code,
       r.room_name,
       r.building,
       r.capacity,
       r.room_type,
       r.amenities,
       r.is_active,
       COUNT(DISTINCT t.timetable_id)::int AS timetable_count,
       COUNT(DISTINCT CASE WHEN rb.status IN ('Approved', 'Pending') THEN rb.booking_id END)::int AS booking_count
     FROM rooms r
     LEFT JOIN timetable_slots t ON t.room_id = r.room_id
     LEFT JOIN room_bookings rb ON rb.room_id = r.room_id
     ${whereClause}
     GROUP BY r.room_id, r.room_code, r.room_name, r.building, r.capacity, r.room_type, r.amenities, r.is_active
     ORDER BY r.room_code ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.createRoom = asyncHandler(async (req, res) => {
  const { room_code, room_name, building, capacity, room_type, amenities } = req.body;
  if (!room_code?.trim() || !room_name?.trim() || !building?.trim()) {
    throw httpError(400, 'Room code, room name, and building are required.');
  }
  const cap = Number(capacity);
  if (!Number.isInteger(cap) || cap <= 0) {
    throw httpError(400, 'Capacity must be a positive integer.');
  }
  if (!VALID_ROOM_TYPES.includes(room_type)) {
    throw httpError(400, `Room type must be one of: ${VALID_ROOM_TYPES.join(', ')}`);
  }

  const resCreate = await query(
    `INSERT INTO rooms (room_code, room_name, building, capacity, room_type, amenities)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      room_code.trim().toUpperCase(),
      room_name.trim(),
      building.trim(),
      cap,
      room_type,
      amenities ? amenities.trim() : null,
    ]
  );
  res.status(201).json(resCreate.rows[0]);
});

exports.updateRoom = asyncHandler(async (req, res) => {
  const roomId = requirePositiveInt(req.params.id, 'Room ID');
  const { room_code, room_name, building, capacity, room_type, amenities, is_active = true } = req.body;
  if (!room_code?.trim() || !room_name?.trim() || !building?.trim()) {
    throw httpError(400, 'Room code, room name, and building are required.');
  }
  const cap = Number(capacity);
  if (!Number.isInteger(cap) || cap <= 0) {
    throw httpError(400, 'Capacity must be a positive integer.');
  }
  if (!VALID_ROOM_TYPES.includes(room_type)) {
    throw httpError(400, `Room type must be one of: ${VALID_ROOM_TYPES.join(', ')}`);
  }

  const result = await query(
    `UPDATE rooms
     SET room_code = $1, room_name = $2, building = $3, capacity = $4, room_type = $5, amenities = $6, is_active = $7
     WHERE room_id = $8
     RETURNING *`,
    [
      room_code.trim().toUpperCase(),
      room_name.trim(),
      building.trim(),
      cap,
      room_type,
      amenities ? amenities.trim() : null,
      Boolean(is_active),
      roomId,
    ]
  );
  if (result.rows.length === 0) {
    throw httpError(404, 'Room not found.');
  }
  res.json(result.rows[0]);
});

exports.deleteRoom = asyncHandler(async (req, res) => {
  const roomId = requirePositiveInt(req.params.id, 'Room ID');
  const result = await query('DELETE FROM rooms WHERE room_id = $1', [roomId]);
  if (result.rowCount === 0) {
    throw httpError(404, 'Room not found.');
  }
  res.json({ deleted: true, room_id: roomId });
});

// ==========================================
// TIMETABLE SLOTS (WITH ROOM & TEACHER CLASH DETECTION)
// ==========================================
exports.listTimetable = asyncHandler(async (req, res) => {
  const { day_of_week, room_id, course_id, faculty_id, search } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 20);
  const conditions = [];
  const params = [];

  if (day_of_week && VALID_DAYS.includes(day_of_week)) {
    params.push(day_of_week);
    conditions.push(`t.day_of_week = $${params.length}`);
  }
  if (room_id) {
    params.push(Number(room_id));
    conditions.push(`t.room_id = $${params.length}`);
  }
  if (course_id) {
    params.push(Number(course_id));
    conditions.push(`t.course_id = $${params.length}`);
  }
  if (faculty_id) {
    params.push(Number(faculty_id));
    conditions.push(`COALESCE(t.faculty_id, c.faculty_id) = $${params.length}`);
  }
  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(c.course_code) LIKE $${params.length} OR LOWER(c.course_name) LIKE $${params.length} OR LOWER(r.room_code) LIKE $${params.length} OR LOWER(COALESCE(f.name, '')) LIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM timetable_slots t
     JOIN courses c ON c.course_id = t.course_id
     JOIN rooms r ON r.room_id = t.room_id
     LEFT JOIN faculty f ON f.faculty_id = COALESCE(t.faculty_id, c.faculty_id)
     ${whereClause}`,
    params
  );

  params.push(limit, offset);
  const result = await query(
    `SELECT
       t.timetable_id,
       t.course_id,
       c.course_code,
       c.course_name,
       c.semester,
       t.room_id,
       r.room_code,
       r.room_name,
       r.building,
       COALESCE(t.faculty_id, c.faculty_id) AS faculty_id,
       f.name AS faculty_name,
       t.day_of_week,
       t.start_time,
       t.end_time
     FROM timetable_slots t
     JOIN courses c ON c.course_id = t.course_id
     JOIN rooms r ON r.room_id = t.room_id
     LEFT JOIN faculty f ON f.faculty_id = COALESCE(t.faculty_id, c.faculty_id)
     ${whereClause}
     ORDER BY
       CASE t.day_of_week
         WHEN 'Mon' THEN 1 WHEN 'Tue' THEN 2 WHEN 'Wed' THEN 3
         WHEN 'Thu' THEN 4 WHEN 'Fri' THEN 5 ELSE 6
       END,
       t.start_time ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

async function checkTimetableClash({ roomId, facultyId, dayOfWeek, startTime, endTime, excludeId = null }) {
  const roomParams = [roomId, dayOfWeek, endTime, startTime];
  let roomExclude = '';
  if (excludeId) {
    roomParams.push(excludeId);
    roomExclude = `AND t.timetable_id != $${roomParams.length}`;
  }
  const roomClash = await query(
    `SELECT t.timetable_id, c.course_code, c.course_name, t.start_time, t.end_time, r.room_code
     FROM timetable_slots t
     JOIN courses c ON c.course_id = t.course_id
     JOIN rooms r ON r.room_id = t.room_id
     WHERE t.room_id = $1 AND t.day_of_week = $2
       AND t.start_time < $3 AND t.end_time > $4
       ${roomExclude}
     LIMIT 1`,
    roomParams
  );
  if (roomClash.rows.length > 0) {
    const cl = roomClash.rows[0];
    throw httpError(
      409,
      `Timetable room clash: ${cl.room_code} is already scheduled for ${cl.course_code} (${cl.start_time}–${cl.end_time}) on ${dayOfWeek}.`
    );
  }

  if (facultyId) {
    const facParams = [facultyId, dayOfWeek, endTime, startTime];
    let facExclude = '';
    if (excludeId) {
      facParams.push(excludeId);
      facExclude = `AND t.timetable_id != $${facParams.length}`;
    }
    const facClash = await query(
      `SELECT t.timetable_id, c.course_code, t.start_time, t.end_time, f.name AS faculty_name
       FROM timetable_slots t
       JOIN courses c ON c.course_id = t.course_id
       JOIN faculty f ON f.faculty_id = COALESCE(t.faculty_id, c.faculty_id)
       WHERE COALESCE(t.faculty_id, c.faculty_id) = $1 AND t.day_of_week = $2
         AND t.start_time < $3 AND t.end_time > $4
         ${facExclude}
       LIMIT 1`,
      facParams
    );
    if (facClash.rows.length > 0) {
      const cl = facClash.rows[0];
      throw httpError(
        409,
        `Teacher clash: ${cl.faculty_name} is already teaching ${cl.course_code} (${cl.start_time}–${cl.end_time}) on ${dayOfWeek}.`
      );
    }
  }
}

exports.createTimetableSlot = asyncHandler(async (req, res) => {
  const { course_id, room_id, faculty_id, day_of_week, start_time, end_time } = req.body;
  if (!course_id || !room_id || !VALID_DAYS.includes(day_of_week)) {
    throw httpError(400, 'course_id, room_id, and valid day_of_week (Mon–Sat) are required.');
  }
  if (!isValidTimeHHMM(start_time) || !isValidTimeHHMM(end_time) || start_time.trim() >= end_time.trim()) {
    throw httpError(400, 'Valid start_time and end_time (HH:MM) with start_time < end_time are required.');
  }

  const courseRes = await query('SELECT course_id, faculty_id FROM courses WHERE course_id = $1', [Number(course_id)]);
  if (courseRes.rows.length === 0) {
    throw httpError(404, 'Course not found.');
  }
  const effectiveFacultyId = faculty_id ? Number(faculty_id) : courseRes.rows[0].faculty_id;

  await checkTimetableClash({
    roomId: Number(room_id),
    facultyId: effectiveFacultyId,
    dayOfWeek: day_of_week,
    startTime: start_time.trim(),
    endTime: end_time.trim(),
  });

  const insertRes = await query(
    `INSERT INTO timetable_slots (course_id, room_id, faculty_id, day_of_week, start_time, end_time)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [Number(course_id), Number(room_id), effectiveFacultyId, day_of_week, start_time.trim(), end_time.trim()]
  );

  res.status(201).json(insertRes.rows[0]);
});

exports.deleteTimetableSlot = asyncHandler(async (req, res) => {
  const timetableId = requirePositiveInt(req.params.id, 'Timetable ID');
  const result = await query('DELETE FROM timetable_slots WHERE timetable_id = $1', [timetableId]);
  if (result.rowCount === 0) {
    throw httpError(404, 'Timetable slot not found.');
  }
  res.json({ deleted: true, timetable_id: timetableId });
});

// ==========================================
// ROOM BOOKINGS (WITH CLASH DETECTION)
// ==========================================
async function checkBookingClashes({ roomId, bookingDate, startTime, endTime, excludeBookingId = null }) {
  // 1. Check room exists and is active
  const roomCheck = await query('SELECT room_id, room_code, is_active FROM rooms WHERE room_id = $1', [roomId]);
  if (roomCheck.rows.length === 0) {
    throw httpError(404, 'Selected room not found.');
  }
  if (!roomCheck.rows[0].is_active) {
    throw httpError(400, `Room ${roomCheck.rows[0].room_code} is currently inactive.`);
  }

  // 2. Check existing Approved/Pending bookings on the same room & date
  const bParams = [roomId, bookingDate, endTime, startTime];
  let excludeClause = '';
  if (excludeBookingId) {
    bParams.push(excludeBookingId);
    excludeClause = `AND rb.booking_id != $${bParams.length}`;
  }

  const bookingClash = await query(
    `SELECT rb.booking_id, rb.title, rb.start_time, rb.end_time, rb.status, r.room_code
     FROM room_bookings rb
     JOIN rooms r ON r.room_id = rb.room_id
     WHERE rb.room_id = $1
       AND rb.booking_date = $2::date
       AND rb.status IN ('Approved', 'Pending')
       AND rb.start_time < $3
       AND rb.end_time > $4
       ${excludeClause}
     LIMIT 1`,
    bParams
  );

  if (bookingClash.rows.length > 0) {
    const cl = bookingClash.rows[0];
    throw httpError(
      409,
      `Room booking clash: ${cl.room_code} already has "${cl.title}" (${cl.status}) from ${cl.start_time} to ${cl.end_time} on ${bookingDate}.`
    );
  }

  // 3. Check weekly academic timetable on that day of week
  const dayName = dayOfWeekFromDate(bookingDate);
  if (VALID_DAYS.includes(dayName)) {
    const ttClash = await query(
      `SELECT t.timetable_id, c.course_code, c.course_name, t.start_time, t.end_time, r.room_code
       FROM timetable_slots t
       JOIN courses c ON c.course_id = t.course_id
       JOIN rooms r ON r.room_id = t.room_id
       WHERE t.room_id = $1
         AND t.day_of_week = $2
         AND t.start_time < $3
         AND t.end_time > $4
       LIMIT 1`,
      [roomId, dayName, endTime, startTime]
    );
    if (ttClash.rows.length > 0) {
      const cl = ttClash.rows[0];
      throw httpError(
        409,
        `Timetable clash: ${cl.room_code} is reserved for ${cl.course_code} (${cl.course_name}) on ${dayName} ${cl.start_time}–${cl.end_time}.`
      );
    }
  }
}

exports.listBookings = asyncHandler(async (req, res) => {
  const { room_id, status, date, search, mine } = req.query;
  const { page, limit, offset } = parsePagination(req.query, 10);
  const conditions = [];
  const params = [];

  if (mine === 'true') {
    params.push(req.user.user_id);
    conditions.push(`rb.booked_by_user_id = $${params.length}`);
  }
  if (room_id) {
    params.push(Number(room_id));
    conditions.push(`rb.room_id = $${params.length}`);
  }
  if (status && VALID_BOOKING_STATUSES.includes(status)) {
    params.push(status);
    conditions.push(`rb.status = $${params.length}`);
  }
  if (date && isValidDateYYYYMMDD(date)) {
    params.push(date.trim());
    conditions.push(`rb.booking_date = $${params.length}::date`);
  }
  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(rb.title) LIKE $${params.length} OR LOWER(COALESCE(rb.purpose, '')) LIKE $${params.length} OR LOWER(r.room_code) LIKE $${params.length} OR LOWER(u.full_name) LIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM room_bookings rb
     JOIN rooms r ON r.room_id = rb.room_id
     JOIN users u ON u.user_id = rb.booked_by_user_id
     ${whereClause}`,
    params
  );

  params.push(limit, offset);
  const result = await query(
    `SELECT
       rb.booking_id,
       rb.room_id,
       r.room_code,
       r.room_name,
       r.building,
       r.capacity,
       rb.booked_by_user_id,
       u.full_name AS booked_by_name,
       u.role AS booked_by_role,
       rb.title,
       rb.purpose,
       TO_CHAR(rb.booking_date, 'YYYY-MM-DD') AS booking_date,
       rb.start_time,
       rb.end_time,
       rb.status,
       rb.created_at
     FROM room_bookings rb
     JOIN rooms r ON r.room_id = rb.room_id
     JOIN users u ON u.user_id = rb.booked_by_user_id
     ${whereClause}
     ORDER BY rb.booking_date DESC, rb.start_time ASC, rb.booking_id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json(paginatedResponse(result.rows, countRes.rows[0].total, page, limit));
});

exports.createBooking = asyncHandler(async (req, res) => {
  const { room_id, title, purpose, booking_date, start_time, end_time } = req.body;
  if (!room_id || !title?.trim() || !isValidDateYYYYMMDD(booking_date)) {
    throw httpError(400, 'Room, title, and valid booking_date (YYYY-MM-DD) are required.');
  }
  if (!isValidTimeHHMM(start_time) || !isValidTimeHHMM(end_time) || start_time.trim() >= end_time.trim()) {
    throw httpError(400, 'Valid start_time and end_time (HH:MM) with start_time < end_time are required.');
  }

  const roomId = Number(room_id);
  const cleanDate = booking_date.trim();
  const cleanStart = start_time.trim();
  const cleanEnd = end_time.trim();

  await checkBookingClashes({
    roomId,
    bookingDate: cleanDate,
    startTime: cleanStart,
    endTime: cleanEnd,
  });

  const initialStatus = req.user.role === 'student' ? 'Pending' : 'Approved';

  const insertRes = await query(
    `INSERT INTO room_bookings (room_id, booked_by_user_id, title, purpose, booking_date, start_time, end_time, status)
     VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8)
     RETURNING booking_id`,
    [
      roomId,
      req.user.user_id,
      title.trim(),
      purpose ? purpose.trim() : null,
      cleanDate,
      cleanStart,
      cleanEnd,
      initialStatus,
    ]
  );

  const created = await query(
    `SELECT
       rb.booking_id,
       rb.room_id,
       r.room_code,
       r.room_name,
       r.building,
       rb.booked_by_user_id,
       u.full_name AS booked_by_name,
       u.role AS booked_by_role,
       rb.title,
       rb.purpose,
       TO_CHAR(rb.booking_date, 'YYYY-MM-DD') AS booking_date,
       rb.start_time,
       rb.end_time,
       rb.status
     FROM room_bookings rb
     JOIN rooms r ON r.room_id = rb.room_id
     JOIN users u ON u.user_id = rb.booked_by_user_id
     WHERE rb.booking_id = $1`,
    [insertRes.rows[0].booking_id]
  );

  res.status(201).json(created.rows[0]);
});

exports.updateBookingStatus = asyncHandler(async (req, res) => {
  const bookingId = requirePositiveInt(req.params.id, 'Booking ID');
  const { status } = req.body;
  if (!VALID_BOOKING_STATUSES.includes(status)) {
    throw httpError(400, `Status must be one of: ${VALID_BOOKING_STATUSES.join(', ')}`);
  }

  const existingRes = await query(
    `SELECT booking_id, room_id, booked_by_user_id, TO_CHAR(booking_date, 'YYYY-MM-DD') AS booking_date, start_time, end_time, status
     FROM room_bookings
     WHERE booking_id = $1`,
    [bookingId]
  );
  if (existingRes.rows.length === 0) {
    throw httpError(404, 'Booking not found.');
  }
  const existing = existingRes.rows[0];

  // Students can only cancel their own booking
  if (req.user.role === 'student') {
    if (existing.booked_by_user_id !== req.user.user_id || status !== 'Cancelled') {
      throw httpError(403, 'Students can only cancel their own bookings.');
    }
  }

  if (status === 'Approved' || status === 'Pending') {
    await checkBookingClashes({
      roomId: existing.room_id,
      bookingDate: existing.booking_date,
      startTime: existing.start_time,
      endTime: existing.end_time,
      excludeBookingId: bookingId,
    });
  }

  const updated = await query(
    'UPDATE room_bookings SET status = $1 WHERE booking_id = $2 RETURNING booking_id, status',
    [status, bookingId]
  );

  res.json(updated.rows[0]);
});

exports.deleteBooking = asyncHandler(async (req, res) => {
  const bookingId = requirePositiveInt(req.params.id, 'Booking ID');
  const existing = await query('SELECT booked_by_user_id FROM room_bookings WHERE booking_id = $1', [bookingId]);
  if (existing.rows.length === 0) {
    throw httpError(404, 'Booking not found.');
  }
  if (req.user.role === 'student' && existing.rows[0].booked_by_user_id !== req.user.user_id) {
    throw httpError(403, 'You can only delete your own booking.');
  }

  await query('DELETE FROM room_bookings WHERE booking_id = $1', [bookingId]);
  res.json({ deleted: true, booking_id: bookingId });
});
