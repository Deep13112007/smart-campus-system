const API_BASE = `${import.meta.env.VITE_API_URL || ''}/api`;

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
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
  getDashboard: () => request('/dashboard/overview'),

  // Departments
  getDepartments: () => request('/departments'),
  createDepartment: (body) => request('/departments', { method: 'POST', body: JSON.stringify(body) }),
  updateDepartment: (id, body) => request(`/departments/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDepartment: (id) => request(`/departments/${id}`, { method: 'DELETE' }),

  // Students
  getStudents: (params) => request(`/students${buildQuery(params)}`),
  createStudent: (body) => request('/students', { method: 'POST', body: JSON.stringify(body) }),
  updateStudent: (id, body) => request(`/students/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteStudent: (id) => request(`/students/${id}`, { method: 'DELETE' }),

  // Faculty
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

  // Enrollments
  getEnrollments: (params) => request(`/enrollments${buildQuery(params)}`),
  createEnrollment: (body) => request('/enrollments', { method: 'POST', body: JSON.stringify(body) }),
  updateGrade: (id, grade) =>
    request(`/enrollments/${id}/grade`, { method: 'PATCH', body: JSON.stringify({ grade }) }),
  deleteEnrollment: (id) => request(`/enrollments/${id}`, { method: 'DELETE' }),

  // Smart Attendance
  getAttendance: (params) => request(`/attendance${buildQuery(params)}`),
  getAttendanceReport: (params) => request(`/attendance/report${buildQuery(params)}`),
  scanAttendance: (body) => request('/attendance/scan', { method: 'POST', body: JSON.stringify(body) }),
  bulkAttendance: (body) => request('/attendance/bulk', { method: 'POST', body: JSON.stringify(body) }),
  deleteAttendance: (id) => request(`/attendance/${id}`, { method: 'DELETE' }),

  // DBMS / SQL Runner
  getDbmsPresets: () => request('/dbms/presets'),
  runDbmsPreset: (key) => request(`/dbms/presets/${key}`),
  runCustomSql: (sql) => request('/dbms/query', { method: 'POST', body: JSON.stringify({ sql }) }),
  getDbmsSchema: () => request('/dbms/schema'),
};
