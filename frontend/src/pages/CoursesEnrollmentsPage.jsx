import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Pencil, Trash2, BookOpen, Award } from 'lucide-react';
import { api } from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';

const GRADES = ['NA', 'A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F'];

export default function CoursesEnrollmentsPage({ user, refreshSignal, notify }) {
  const isAdmin = user?.role === 'admin';
  const canGrade = user?.role === 'admin' || user?.role === 'teacher';
  const isStudent = user?.role === 'student';

  const [tab, setTab] = useState(isStudent ? 'enrollments' : 'courses');
  const [courses, setCourses] = useState([]);
  const [coursePagination, setCoursePagination] = useState(null);
  const [coursePage, setCoursePage] = useState(1);

  const [enrollments, setEnrollments] = useState([]);
  const [enrollPagination, setEnrollPagination] = useState(null);
  const [enrollPage, setEnrollPage] = useState(1);

  const [departments, setDepartments] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [students, setStudents] = useState([]);
  const [allCourses, setAllCourses] = useState([]);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [courseForm, setCourseForm] = useState({
    course_code: '',
    course_name: '',
    credits: '4',
    semester: '4',
    dept_id: '',
    faculty_id: '',
  });
  const [saving, setSaving] = useState(false);

  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [enrollForm, setEnrollForm] = useState({ student_id: '', course_id: '', marks: '', grade: 'NA' });

  const [gradeModal, setGradeModal] = useState(null);
  const [gradeForm, setGradeForm] = useState({ marks: '', grade: 'NA', remarks: '' });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMeta = useCallback(async () => {
    try {
      const reqs = [
        api.getDepartments({ limit: 100 }),
        api.getFaculty({ limit: 100 }),
        api.getCourses({ limit: 100 }),
      ];
      if (!isStudent) {
        reqs.push(api.getStudents({ limit: 100 }));
      }
      const results = await Promise.all(reqs);
      setDepartments(results[0].items || []);
      setFaculty(results[1].items || []);
      setAllCourses(results[2].items || []);
      if (results[3]) setStudents(results[3].items || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [isStudent, notify]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'courses') {
        const res = await api.getCourses({
          search,
          dept_id: deptFilter,
          page: coursePage,
          limit: 8,
        });
        setCourses(res.items || []);
        setCoursePagination(res.pagination || null);
      } else {
        const res = await api.getEnrollments({
          search,
          course_id: courseFilter,
          grade: gradeFilter,
          page: enrollPage,
          limit: 10,
        });
        setEnrollments(res.items || []);
        setEnrollPagination(res.pagination || null);
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, search, deptFilter, courseFilter, gradeFilter, coursePage, enrollPage, notify]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta, refreshSignal]);

  useEffect(() => {
    const t = setTimeout(loadList, 180);
    return () => clearTimeout(t);
  }, [loadList, refreshSignal]);

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    if (!courseForm.course_code.trim() || !courseForm.course_name.trim() || !courseForm.dept_id) {
      notify('Course code, name, and department are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...courseForm,
        credits: Number(courseForm.credits),
        semester: Number(courseForm.semester),
        dept_id: Number(courseForm.dept_id),
        faculty_id: courseForm.faculty_id ? Number(courseForm.faculty_id) : null,
      };
      if (editingCourse) {
        await api.updateCourse(editingCourse.course_id, payload);
        notify('Course updated.');
      } else {
        await api.createCourse(payload);
        notify('Course created.');
      }
      setCourseModalOpen(false);
      loadList();
      loadMeta();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEnrollSubmit = async (e) => {
    e.preventDefault();
    if (!enrollForm.student_id || !enrollForm.course_id) {
      notify('Select both student and course.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.createEnrollment({
        student_id: Number(enrollForm.student_id),
        course_id: Number(enrollForm.course_id),
        marks: enrollForm.marks !== '' ? Number(enrollForm.marks) : undefined,
        grade: enrollForm.grade,
      });
      notify('Student enrolled in course.');
      setEnrollModalOpen(false);
      loadList();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGrade = async (e) => {
    e.preventDefault();
    if (!gradeModal) return;
    if (gradeForm.marks !== '' && (Number(gradeForm.marks) < 0 || Number(gradeForm.marks) > 100)) {
      notify('Marks must be between 0 and 100.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.updateGrade(gradeModal.enrollment_id, {
        marks: gradeForm.marks !== '' ? Number(gradeForm.marks) : undefined,
        grade: gradeForm.grade,
        remarks: gradeForm.remarks,
      });
      notify('Grade updated.');
      setGradeModal(null);
      loadList();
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
      if (deleteTarget.type === 'course') {
        await api.deleteCourse(deleteTarget.id);
        notify('Course deleted.');
      } else {
        await api.deleteEnrollment(deleteTarget.id);
        notify('Enrollment removed.');
      }
      setDeleteTarget(null);
      loadList();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Tabs + Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl self-start">
          <button
            onClick={() => {
              setTab('courses');
              setSearch('');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'courses' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Courses Catalog
          </button>
          <button
            onClick={() => {
              setTab('enrollments');
              setSearch('');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'enrollments' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {isStudent ? 'My Results & Grades' : 'Enrollments & Grades'}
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
                setCoursePage(1);
                setEnrollPage(1);
              }}
              placeholder={
                tab === 'courses'
                  ? 'Search course code, name, or instructor...'
                  : 'Search student, enrollment no, or course...'
              }
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm"
            />
          </div>

          {tab === 'courses' ? (
            <select
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setCoursePage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.dept_id} value={d.dept_id}>
                  {d.dept_name}
                </option>
              ))}
            </select>
          ) : (
            <>
              <select
                value={courseFilter}
                onChange={(e) => {
                  setCourseFilter(e.target.value);
                  setEnrollPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">All Courses</option>
                {allCourses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {c.course_code}
                  </option>
                ))}
              </select>
              <select
                value={gradeFilter}
                onChange={(e) => {
                  setGradeFilter(e.target.value);
                  setEnrollPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">All Grades</option>
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    Grade {g}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        {isAdmin && (
          <button
            onClick={() => {
              if (tab === 'courses') {
                setEditingCourse(null);
                setCourseForm({
                  course_code: '',
                  course_name: '',
                  credits: '4',
                  semester: '4',
                  dept_id: departments[0]?.dept_id ? String(departments[0].dept_id) : '',
                  faculty_id: '',
                });
                setCourseModalOpen(true);
              } else {
                setEnrollForm({
                  student_id: students[0]?.student_id ? String(students[0].student_id) : '',
                  course_id: allCourses[0]?.course_id ? String(allCourses[0].course_id) : '',
                  marks: '',
                  grade: 'NA',
                });
                setEnrollModalOpen(true);
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shrink-0"
          >
            <Plus className="w-4 h-4" />
            {tab === 'courses' ? 'Add Course' : 'Enroll Student'}
          </button>
        )}
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading...</div>
        ) : tab === 'courses' ? (
          courses.length === 0 ? (
            <div className="p-12 text-center">
              <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No courses found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Code</th>
                    <th className="px-5 py-3.5 font-semibold">Course Name</th>
                    <th className="px-5 py-3.5 font-semibold">Department</th>
                    <th className="px-5 py-3.5 font-semibold">Credits / Sem</th>
                    <th className="px-5 py-3.5 font-semibold">Teacher</th>
                    <th className="px-5 py-3.5 font-semibold">Enrolled</th>
                    {isAdmin && <th className="px-5 py-3.5 font-semibold text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {courses.map((c) => (
                    <tr key={c.course_id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-indigo-700">
                        {c.course_code}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{c.course_name}</td>
                      <td className="px-5 py-3.5 text-slate-600">{c.dept_name}</td>
                      <td className="px-5 py-3.5 tabular-nums text-slate-700">
                        {c.credits} cr · Sem {c.semester}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {c.faculty_name || <span className="text-slate-400">Unassigned</span>}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums font-medium">{c.enrolled_count ?? 0}</td>
                      {isAdmin && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => {
                                setEditingCourse(c);
                                setCourseForm({
                                  course_code: c.course_code,
                                  course_name: c.course_name,
                                  credits: String(c.credits),
                                  semester: String(c.semester || 1),
                                  dept_id: String(c.dept_id),
                                  faculty_id: c.faculty_id ? String(c.faculty_id) : '',
                                });
                                setCourseModalOpen(true);
                              }}
                              className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() =>
                                setDeleteTarget({ type: 'course', id: c.course_id, label: c.course_name })
                              }
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : enrollments.length === 0 ? (
          <div className="p-12 text-center">
            <Award className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No enrollments or grades found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Student</th>
                  <th className="px-5 py-3.5 font-semibold">Course</th>
                  <th className="px-5 py-3.5 font-semibold">Marks</th>
                  <th className="px-5 py-3.5 font-semibold">Grade</th>
                  <th className="px-5 py-3.5 font-semibold">Remarks</th>
                  {canGrade && <th className="px-5 py-3.5 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrollments.map((e) => (
                  <tr key={e.enrollment_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{e.student_name}</div>
                      <div className="font-mono text-xs text-slate-500">{e.enrollment_no}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-mono text-xs font-bold text-indigo-700">{e.course_code}</div>
                      <div className="text-slate-700">{e.course_name}</div>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums font-medium">
                      {e.marks !== null && e.marks !== undefined ? `${e.marks}/100` : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {e.grade}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 max-w-xs truncate">
                      {e.remarks || '—'}
                    </td>
                    {canGrade && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => {
                              setGradeModal(e);
                              setGradeForm({
                                marks: e.marks !== null && e.marks !== undefined ? String(e.marks) : '',
                                grade: e.grade || 'NA',
                                remarks: e.remarks || '',
                              });
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                          >
                            Update Grade
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'enrollment',
                                  id: e.enrollment_id,
                                  label: `${e.student_name} from ${e.course_code}`,
                                })
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          pagination={tab === 'courses' ? coursePagination : enrollPagination}
          onPageChange={tab === 'courses' ? setCoursePage : setEnrollPage}
        />
      </div>

      {/* Add/Edit Course Modal */}
      <Modal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={editingCourse ? 'Edit Course' : 'Create Course'}
      >
        <form onSubmit={handleSaveCourse} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
              <input
                type="text"
                required
                value={courseForm.course_code}
                onChange={(e) => setCourseForm({ ...courseForm, course_code: e.target.value })}
                placeholder="CS305"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course Name *</label>
              <input
                type="text"
                required
                value={courseForm.course_name}
                onChange={(e) => setCourseForm({ ...courseForm, course_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Credits *</label>
              <input
                type="number"
                min="1"
                max="10"
                required
                value={courseForm.credits}
                onChange={(e) => setCourseForm({ ...courseForm, credits: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester *</label>
              <select
                value={courseForm.semester}
                onChange={(e) => setCourseForm({ ...courseForm, semester: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    Sem {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department *</label>
              <select
                required
                value={courseForm.dept_id}
                onChange={(e) => setCourseForm({ ...courseForm, dept_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">Select Dept</option>
                {departments.map((d) => (
                  <option key={d.dept_id} value={d.dept_id}>
                    {d.dept_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Teacher</label>
              <select
                value={courseForm.faculty_id}
                onChange={(e) => setCourseForm({ ...courseForm, faculty_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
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

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCourseModalOpen(false)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
            >
              {saving ? 'Saving...' : 'Save Course'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Enroll Modal */}
      <Modal open={enrollModalOpen} onClose={() => setEnrollModalOpen(false)} title="Enroll Student in Course">
        <form onSubmit={handleEnrollSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Student *</label>
            <select
              required
              value={enrollForm.student_id}
              onChange={(e) => setEnrollForm({ ...enrollForm, student_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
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
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {allCourses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_code} — {c.course_name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEnrollModalOpen(false)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white"
            >
              {saving ? 'Enrolling...' : 'Enroll Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Update Grade Modal */}
      <Modal
        open={Boolean(gradeModal)}
        onClose={() => setGradeModal(null)}
        title="Update Marks & Grade"
        subtitle={gradeModal ? `${gradeModal.student_name} · ${gradeModal.course_code}` : ''}
      >
        <form onSubmit={handleSaveGrade} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Marks (0–100, auto-computes grade)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={gradeForm.marks}
                onChange={(e) => setGradeForm({ ...gradeForm, marks: e.target.value })}
                placeholder="e.g. 88"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Grade Override
              </label>
              <select
                value={gradeForm.grade}
                onChange={(e) => setGradeForm({ ...gradeForm, grade: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
            <input
              type="text"
              value={gradeForm.remarks}
              onChange={(e) => setGradeForm({ ...gradeForm, remarks: e.target.value })}
              placeholder="Optional faculty feedback"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGradeModal(null)}
              className="px-4 py-2 text-sm rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white"
            >
              {saving ? 'Saving...' : 'Save Grade'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Remove "${deleteTarget?.label}"?`}
      />
    </div>
  );
}
