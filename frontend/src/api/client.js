const API_BASE = `${import.meta.env.VITE_API_URL || ''}/api`;
const TOKEN_KEY = 'smartcampus_token';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage issues
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }

  if (res.status === 401 && unauthorizedHandler && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
    unauthorizedHandler();
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed with status ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const api = {
  getHealth: () => request('/health'),

  // Auth
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  getMe: () => request('/auth/me'),
  getUsers: (params) => request(`/auth/users${buildQuery(params)}`),
  createUser: (body) => request('/auth/users', { method: 'POST', body: JSON.stringify(body) }),

  // Dashboards
  getDashboard: () => request('/dashboard/overview'),
  getStudentDashboard: (params) => request(`/dashboard/student${buildQuery(params)}`),

  // Departments
  getDepartments: (params) => request(`/departments${buildQuery(params)}`),
  createDepartment: (body) => request('/departments', { method: 'POST', body: JSON.stringify(body) }),
  updateDepartment: (id, body) => request(`/departments/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDepartment: (id) => request(`/departments/${id}`, { method: 'DELETE' }),

  // Students
  getStudents: (params) => request(`/students${buildQuery(params)}`),
  createStudent: (body) => request('/students', { method: 'POST', body: JSON.stringify(body) }),
  updateStudent: (id, body) => request(`/students/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteStudent: (id) => request(`/students/${id}`, { method: 'DELETE' }),

  // Faculty / Teachers
  getFaculty: (params) => request(`/faculty${buildQuery(params)}`),
  createFaculty: (body) => request('/faculty', { method: 'POST', body: JSON.stringify(body) }),
  updateFaculty: (id, body) => request(`/faculty/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteFaculty: (id) => request(`/faculty/${id}`, { method: 'DELETE' }),

  // Courses
  getCourses: (params) => request(`/courses${buildQuery(params)}`),
  createCourse: (body) => request('/courses', { method: 'POST', body: JSON.stringify(body) }),
  updateCourse: (id, body) => request(`/courses/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  assignCourseFaculty: (id, faculty_id) =>
    request(`/courses/${id}/faculty`, { method: 'PATCH', body: JSON.stringify({ faculty_id }) }),
  deleteCourse: (id) => request(`/courses/${id}`, { method: 'DELETE' }),

  // Enrollments & Grades
  getEnrollments: (params) => request(`/enrollments${buildQuery(params)}`),
  createEnrollment: (body) => request('/enrollments', { method: 'POST', body: JSON.stringify(body) }),
  updateGrade: (id, body) =>
    request(`/enrollments/${id}/grade`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteEnrollment: (id) => request(`/enrollments/${id}`, { method: 'DELETE' }),

  // Attendance
  getAttendance: (params) => request(`/attendance${buildQuery(params)}`),
  getAttendanceReport: (params) => request(`/attendance/report${buildQuery(params)}`),
  scanAttendance: (body) => request('/attendance/scan', { method: 'POST', body: JSON.stringify(body) }),
  bulkAttendance: (body) => request('/attendance/bulk', { method: 'POST', body: JSON.stringify(body) }),
  deleteAttendance: (id) => request(`/attendance/${id}`, { method: 'DELETE' }),

  // Rooms, Timetable & Bookings
  getRooms: (params) => request(`/rooms${buildQuery(params)}`),
  createRoom: (body) => request('/rooms', { method: 'POST', body: JSON.stringify(body) }),
  updateRoom: (id, body) => request(`/rooms/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteRoom: (id) => request(`/rooms/${id}`, { method: 'DELETE' }),

  getTimetable: (params) => request(`/rooms/timetable${buildQuery(params)}`),
  createTimetableSlot: (body) => request('/rooms/timetable', { method: 'POST', body: JSON.stringify(body) }),
  deleteTimetableSlot: (id) => request(`/rooms/timetable/${id}`, { method: 'DELETE' }),

  getBookings: (params) => request(`/rooms/bookings${buildQuery(params)}`),
  createBooking: (body) => request('/rooms/bookings', { method: 'POST', body: JSON.stringify(body) }),
  updateBookingStatus: (id, status) =>
    request(`/rooms/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteBooking: (id) => request(`/rooms/bookings/${id}`, { method: 'DELETE' }),

  // Notices
  getNotices: (params) => request(`/notices${buildQuery(params)}`),
  createNotice: (body) => request('/notices', { method: 'POST', body: JSON.stringify(body) }),
  updateNotice: (id, body) => request(`/notices/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  togglePinNotice: (id) => request(`/notices/${id}/pin`, { method: 'PATCH' }),
  deleteNotice: (id) => request(`/notices/${id}`, { method: 'DELETE' }),

  // Library & Resources
  getResources: (params) => request(`/library/resources${buildQuery(params)}`),
  createResource: (body) => request('/library/resources', { method: 'POST', body: JSON.stringify(body) }),
  updateResource: (id, body) => request(`/library/resources/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteResource: (id) => request(`/library/resources/${id}`, { method: 'DELETE' }),
  getLoans: (params) => request(`/library/loans${buildQuery(params)}`),
  issueLoan: (body) => request('/library/loans', { method: 'POST', body: JSON.stringify(body) }),
  returnLoan: (id) => request(`/library/loans/${id}/return`, { method: 'PATCH' }),

  // DBMS / SQL Runner (Admin)
  getDbmsPresets: () => request('/dbms/presets'),
  runDbmsPreset: (key) => request(`/dbms/presets/${key}`),
  runCustomSql: (sql) => request('/dbms/query', { method: 'POST', body: JSON.stringify({ sql }) }),
  getDbmsSchema: () => request('/dbms/schema'),
};
