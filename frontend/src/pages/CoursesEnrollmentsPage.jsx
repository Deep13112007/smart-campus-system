import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  BookOpen,
  UserPlus,
  GraduationCap,
} from 'lucide-react';
import { api } from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';

const GRADE_OPTIONS = ['NA', 'A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F'];

const EMPTY_COURSE = {
  course_code: '',
  course_name: '',
  credits: '4',
  dept_id: '',
  faculty_id: '',
};

export default function CoursesEnrollmentsPage({ refreshSignal, notify }) {
  const [subTab, setSubTab] = useState('courses');

  const [courses, setCourses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [students, setStudents] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [courseSearch, setCourseSearch] = useState('');
  const [courseDept, setCourseDept] = useState('');

  const [enrollSearch, setEnrollSearch] = useState('');
  const [enrollCourseFilter, setEnrollCourseFilter] = useState('');

  // Course modal
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE);
  const [savingCourse, setSavingCourse] = useState(false);

  // Enroll modal
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [enrollForm, setEnrollForm] = useState({ student_id: '', course_id: '', grade: 'NA' });
  const [savingEnroll, setSavingEnroll] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [courseList, deptList, facList, studList, enrollList] = await Promise.all([
        api.getCourses({ search: courseSearch, dept_id: courseDept }),
        api.getDepartments(),
        api.getFaculty(),
        api.getStudents(),
        api.getEnrollments({ search: enrollSearch, course_id: enrollCourseFilter }),
      ]);
      setCourses(courseList);
      setDepartments(deptList);
      setFaculty(facList);
      setStudents(studList);
      setEnrollments(enrollList);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [courseSearch, courseDept, enrollSearch, enrollCourseFilter, notify]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll, refreshSignal]);

  const openCreateCourse = () => {
    setEditingCourse(null);
    setCourseForm({
      ...EMPTY_COURSE,
      dept_id: departments[0]?.dept_id ? String(departments[0].dept_id) : '',
    });
    setCourseModalOpen(true);
  };

  const openEditCourse = (c) => {
    setEditingCourse(c);
    setCourseForm({
      course_code: c.course_code || '',
      course_name: c.course_name || '',
      credits: String(c.credits ?? 4),
      dept_id: c.dept_id ? String(c.dept_id) : '',
      faculty_id: c.faculty_id ? String(c.faculty_id) : '',
    });
    setCourseModalOpen(true);
  };

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    setSavingCourse(true);
    try {
      const payload = {
        ...courseForm,
        credits: Number(courseForm.credits),
        dept_id: Number(courseForm.dept_id),
        faculty_id: courseForm.faculty_id ? Number(courseForm.faculty_id) : null,
      };
      if (editingCourse) {
        await api.updateCourse(editingCourse.course_id, payload);
        notify('Course updated.');
      } else {
        await api.createCourse(payload);
        notify('New course created.');
      }
      setCourseModalOpen(false);
      fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingCourse(false);
    }
  };

  const handleQuickAssignFaculty = async (courseId, facultyId) => {
    try {
      await api.assignCourseFaculty(courseId, facultyId ? Number(facultyId) : null);
      notify('Faculty assignment updated.');
      fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const openEnrollModal = () => {
    setEnrollForm({
      student_id: students[0]?.student_id ? String(students[0].student_id) : '',
      course_id: courses[0]?.course_id ? String(courses[0].course_id) : '',
      grade: 'NA',
    });
    setEnrollModalOpen(true);
  };

  const handleSaveEnrollment = async (e) => {
    e.preventDefault();
    setSavingEnroll(true);
    try {
      await api.createEnrollment({
        student_id: Number(enrollForm.student_id),
        course_id: Number(enrollForm.course_id),
        grade: enrollForm.grade,
      });
      notify('Student enrolled in course.');
      setEnrollModalOpen(false);
      fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingEnroll(false);
    }
  };

  const handleGradeChange = async (enrollmentId, newGrade) => {
    try {
      await api.updateGrade(enrollmentId, newGrade);
      setEnrollments((prev) =>
        prev.map((row) => (row.enrollment_id === enrollmentId ? { ...row, grade: newGrade } : row))
      );
      notify(`Updated grade to ${newGrade}.`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'course') {
        await api.deleteCourse(deleteTarget.item.course_id);
        notify(`Deleted course ${deleteTarget.item.course_code}.`);
      } else {
        await api.deleteEnrollment(deleteTarget.item.enrollment_id);
        notify('Enrollment removed.');
      }
      setDeleteTarget(null);
      fetchAll();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
          <button
            onClick={() => setSubTab('courses')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              subTab === 'courses'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Courses & Faculty ({courses.length})
          </button>
          <button
            onClick={() => setSubTab('enrollments')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              subTab === 'enrollments'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            Enrollments & Grades ({enrollments.length})
          </button>
        </div>

        {subTab === 'courses' ? (
          <button
            onClick={openCreateCourse}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Course
          </button>
        ) : (
          <button
            onClick={openEnrollModal}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            Enroll Student
          </button>
        )}
      </div>

      {subTab === 'courses' ? (
        <>
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Search course code or title..."
                className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <select
              value={courseDept}
              onChange={(e) => setCourseDept(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.dept_id} value={d.dept_id}>
                  {d.dept_name}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Code</th>
                    <th className="px-5 py-3.5 font-semibold">Course Name</th>
                    <th className="px-5 py-3.5 font-semibold">Credits</th>
                    <th className="px-5 py-3.5 font-semibold">Department</th>
                    <th className="px-5 py-3.5 font-semibold">Assigned Faculty</th>
                    <th className="px-5 py-3.5 font-semibold">Enrolled</th>
                    <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                        Loading courses...
                      </td>
                    </tr>
                  ) : courses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                        No courses found.
                      </td>
                    </tr>
                  ) : (
                    courses.map((c) => (
                      <tr key={c.course_id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-mono text-xs font-bold text-indigo-600">
                          {c.course_code}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">{c.course_name}</td>
                        <td className="px-5 py-3.5 tabular-nums text-slate-700">{c.credits} cr</td>
                        <td className="px-5 py-3.5 text-slate-600">{c.dept_name || '—'}</td>
                        <td className="px-5 py-3.5">
                          <select
                            value={c.faculty_id ? String(c.faculty_id) : ''}
                            onChange={(e) => handleQuickAssignFaculty(c.course_id, e.target.value)}
                            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                          >
                            <option value="">Unassigned</option>
                            {faculty.map((f) => (
                              <option key={f.faculty_id} value={f.faculty_id}>
                                {f.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-5 py-3.5 tabular-nums font-medium text-slate-700">
                          {c.enrolled_count || 0} students
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openEditCourse(c)}
                              className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                              title="Edit Course"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget({ type: 'course', item: c })}
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                              title="Delete Course"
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
        </>
      ) : (
        <>
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={enrollSearch}
                onChange={(e) => setEnrollSearch(e.target.value)}
                placeholder="Search student, enrollment no, course..."
                className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <select
              value={enrollCourseFilter}
              onChange={(e) => setEnrollCourseFilter(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_code} — {c.course_name}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Student</th>
                    <th className="px-5 py-3.5 font-semibold">Department</th>
                    <th className="px-5 py-3.5 font-semibold">Course</th>
                    <th className="px-5 py-3.5 font-semibold">Faculty</th>
                    <th className="px-5 py-3.5 font-semibold">Grade</th>
                    <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                        Loading enrollments...
                      </td>
                    </tr>
                  ) : enrollments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                        No enrollments match the current filter.
                      </td>
                    </tr>
                  ) : (
                    enrollments.map((en) => (
                      <tr key={en.enrollment_id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">{en.student_name}</div>
                          <div className="text-xs font-mono text-slate-500">{en.enrollment_no}</div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{en.student_dept || '—'}</td>
                        <td className="px-5 py-3.5">
                          <span className="font-mono text-xs font-bold text-indigo-600 mr-1.5">
                            {en.course_code}
                          </span>
                          <span className="text-slate-800">{en.course_name}</span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{en.faculty_name || 'Unassigned'}</td>
                        <td className="px-5 py-3.5">
                          <select
                            value={en.grade || 'NA'}
                            onChange={(e) => handleGradeChange(en.enrollment_id, e.target.value)}
                            className={`px-2.5 py-1 rounded-lg border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
                              en.grade === 'A+' || en.grade === 'A'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : en.grade === 'F'
                                ? 'bg-rose-50 border-rose-200 text-rose-700'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            {GRADE_OPTIONS.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() => setDeleteTarget({ type: 'enrollment', item: en })}
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            title="Unenroll Student"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Course Modal */}
      <Modal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={editingCourse ? 'Edit Course' : 'Create New Course'}
        subtitle="Stored in Oracle table: COURSES"
      >
        <form onSubmit={handleSaveCourse} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Course Code *
              </label>
              <input
                type="text"
                required
                value={courseForm.course_code}
                onChange={(e) => setCourseForm({ ...courseForm, course_code: e.target.value })}
                placeholder="CS405"
                className="w-full px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Credits *</label>
              <input
                type="number"
                min={1}
                max={10}
                required
                value={courseForm.credits}
                onChange={(e) => setCourseForm({ ...courseForm, credits: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Course Name *</label>
            <input
              type="text"
              required
              value={courseForm.course_name}
              onChange={(e) => setCourseForm({ ...courseForm, course_name: e.target.value })}
              placeholder="Cloud Computing & Distributed Systems"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department *
              </label>
              <select
                required
                value={courseForm.dept_id}
                onChange={(e) => setCourseForm({ ...courseForm, dept_id: e.target.value })}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assign Faculty
              </label>
              <select
                value={courseForm.faculty_id}
                onChange={(e) => setCourseForm({ ...courseForm, faculty_id: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="">Unassigned</option>
                {faculty.map((f) => (
                  <option key={f.faculty_id} value={f.faculty_id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCourseModalOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCourse}
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingCourse ? 'Saving...' : editingCourse ? 'Update Course' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Enroll Modal */}
      <Modal
        open={enrollModalOpen}
        onClose={() => setEnrollModalOpen(false)}
        title="Enroll Student in Course"
        subtitle="Creates a relational record in Oracle table: ENROLLMENTS"
      >
        <form onSubmit={handleSaveEnrollment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Student *</label>
            <select
              required
              value={enrollForm.student_id}
              onChange={(e) => setEnrollForm({ ...enrollForm, student_id: e.target.value })}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="">Select Student</option>
              {students.map((s) => (
                <option key={s.student_id} value={s.student_id}>
                  {s.enrollment_no} — {s.full_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Course *</label>
            <select
              required
              value={enrollForm.course_id}
              onChange={(e) => setEnrollForm({ ...enrollForm, course_id: e.target.value })}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="">Select Course</option>
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_code} — {c.course_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Grade</label>
            <select
              value={enrollForm.grade}
              onChange={(e) => setEnrollForm({ ...enrollForm, grade: e.target.value })}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              {GRADE_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEnrollModalOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEnroll}
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingEnroll ? 'Enrolling...' : 'Confirm Enrollment'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={deleteTarget?.type === 'course' ? 'Delete Course' : 'Remove Enrollment'}
        message={
          deleteTarget?.type === 'course'
            ? `Delete course "${deleteTarget.item.course_code} — ${deleteTarget.item.course_name}"? Linked enrollments and attendance records will cascade-delete.`
            : `Unenroll ${deleteTarget?.item?.student_name} from ${deleteTarget?.item?.course_code}?`
        }
      />
    </div>
  );
}
