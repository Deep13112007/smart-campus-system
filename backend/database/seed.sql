-- Smart Campus Database Management System
-- Realistic Seed Data for College DBMS Demonstration

-- 1. Departments
INSERT INTO departments (dept_name, hod_name) VALUES ('Computer Science & Engineering', 'Dr. Rajeshwari Iyer');
INSERT INTO departments (dept_name, hod_name) VALUES ('Electronics & Communication', 'Dr. Vikramaditya Rao');
INSERT INTO departments (dept_name, hod_name) VALUES ('Mechanical Engineering', 'Dr. Suresh Kulkarni');
INSERT INTO departments (dept_name, hod_name) VALUES ('Data Science & AI', 'Dr. Meenakshi Nair');

-- 2. Faculty
INSERT INTO faculty (name, email, designation, dept_id) VALUES (
    'Dr. Arvind Krishnan', 'arvind.krishnan@smartcampus.edu', 'Professor',
    (SELECT dept_id FROM departments WHERE dept_name = 'Computer Science & Engineering')
);
INSERT INTO faculty (name, email, designation, dept_id) VALUES (
    'Prof. Sneha Deshmukh', 'sneha.deshmukh@smartcampus.edu', 'Associate Professor',
    (SELECT dept_id FROM departments WHERE dept_name = 'Computer Science & Engineering')
);
INSERT INTO faculty (name, email, designation, dept_id) VALUES (
    'Dr. Karthik Subramanian', 'karthik.s@smartcampus.edu', 'Professor',
    (SELECT dept_id FROM departments WHERE dept_name = 'Data Science & AI')
);
INSERT INTO faculty (name, email, designation, dept_id) VALUES (
    'Prof. Ananya Chatterjee', 'ananya.c@smartcampus.edu', 'Assistant Professor',
    (SELECT dept_id FROM departments WHERE dept_name = 'Electronics & Communication')
);
INSERT INTO faculty (name, email, designation, dept_id) VALUES (
    'Dr. Pranav Joshi', 'pranav.joshi@smartcampus.edu', 'Associate Professor',
    (SELECT dept_id FROM departments WHERE dept_name = 'Mechanical Engineering')
);

-- 3. Students (with Enrollment No & RFID UID)
INSERT INTO students (enrollment_no, full_name, email, semester, dept_id, rfid_uid) VALUES (
    'SC2026CSE001', 'Aarav Sharma', 'aarav.sharma@student.smartcampus.edu', 5,
    (SELECT dept_id FROM departments WHERE dept_name = 'Computer Science & Engineering'), 'RFID-A1001'
);
INSERT INTO students (enrollment_no, full_name, email, semester, dept_id, rfid_uid) VALUES (
    'SC2026CSE002', 'Diya Patel', 'diya.patel@student.smartcampus.edu', 5,
    (SELECT dept_id FROM departments WHERE dept_name = 'Computer Science & Engineering'), 'RFID-A1002'
);
INSERT INTO students (enrollment_no, full_name, email, semester, dept_id, rfid_uid) VALUES (
    'SC2026CSE003', 'Rohan Verma', 'rohan.verma@student.smartcampus.edu', 5,
    (SELECT dept_id FROM departments WHERE dept_name = 'Computer Science & Engineering'), 'RFID-A1003'
);
INSERT INTO students (enrollment_no, full_name, email, semester, dept_id, rfid_uid) VALUES (
    'SC2026DSA004', 'Ishita Menon', 'ishita.menon@student.smartcampus.edu', 3,
    (SELECT dept_id FROM departments WHERE dept_name = 'Data Science & AI'), 'RFID-B2001'
);
INSERT INTO students (enrollment_no, full_name, email, semester, dept_id, rfid_uid) VALUES (
    'SC2026DSA005', 'Kabir Malhotra', 'kabir.malhotra@student.smartcampus.edu', 3,
    (SELECT dept_id FROM departments WHERE dept_name = 'Data Science & AI'), 'RFID-B2002'
);
INSERT INTO students (enrollment_no, full_name, email, semester, dept_id, rfid_uid) VALUES (
    'SC2026ECE006', 'Neha Reddy', 'neha.reddy@student.smartcampus.edu', 7,
    (SELECT dept_id FROM departments WHERE dept_name = 'Electronics & Communication'), 'RFID-C3001'
);
INSERT INTO students (enrollment_no, full_name, email, semester, dept_id, rfid_uid) VALUES (
    'SC2026ECE007', 'Siddharth Nair', 'siddharth.nair@student.smartcampus.edu', 7,
    (SELECT dept_id FROM departments WHERE dept_name = 'Electronics & Communication'), 'RFID-C3002'
);
INSERT INTO students (enrollment_no, full_name, email, semester, dept_id, rfid_uid) VALUES (
    'SC2026MEC008', 'Tanvi Kulkarni', 'tanvi.kulkarni@student.smartcampus.edu', 4,
    (SELECT dept_id FROM departments WHERE dept_name = 'Mechanical Engineering'), 'RFID-D4001'
);

-- 4. Courses
INSERT INTO courses (course_code, course_name, credits, dept_id, faculty_id) VALUES (
    'CS301', 'Database Management Systems', 4,
    (SELECT dept_id FROM departments WHERE dept_name = 'Computer Science & Engineering'),
    (SELECT faculty_id FROM faculty WHERE email = 'arvind.krishnan@smartcampus.edu')
);
INSERT INTO courses (course_code, course_name, credits, dept_id, faculty_id) VALUES (
    'CS302', 'Operating Systems & Architecture', 4,
    (SELECT dept_id FROM departments WHERE dept_name = 'Computer Science & Engineering'),
    (SELECT faculty_id FROM faculty WHERE email = 'sneha.deshmukh@smartcampus.edu')
);
INSERT INTO courses (course_code, course_name, credits, dept_id, faculty_id) VALUES (
    'AI201', 'Machine Learning Foundations', 4,
    (SELECT dept_id FROM departments WHERE dept_name = 'Data Science & AI'),
    (SELECT faculty_id FROM faculty WHERE email = 'karthik.s@smartcampus.edu')
);
INSERT INTO courses (course_code, course_name, credits, dept_id, faculty_id) VALUES (
    'EC401', 'Embedded Systems & IoT', 3,
    (SELECT dept_id FROM departments WHERE dept_name = 'Electronics & Communication'),
    (SELECT faculty_id FROM faculty WHERE email = 'ananya.c@smartcampus.edu')
);
INSERT INTO courses (course_code, course_name, credits, dept_id, faculty_id) VALUES (
    'ME204', 'Thermodynamics & Fluid Mechanics', 3,
    (SELECT dept_id FROM departments WHERE dept_name = 'Mechanical Engineering'),
    (SELECT faculty_id FROM faculty WHERE email = 'pranav.joshi@smartcampus.edu')
);

-- 5. Enrollments
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE001'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'), 'A+'
);
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE001'),
    (SELECT course_id FROM courses WHERE course_code = 'CS302'), 'A'
);
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE002'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'), 'A'
);
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE002'),
    (SELECT course_id FROM courses WHERE course_code = 'CS302'), 'B+'
);
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE003'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'), 'B'
);
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026DSA004'),
    (SELECT course_id FROM courses WHERE course_code = 'AI201'), 'A+'
);
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026DSA004'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'), 'A'
);
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026DSA005'),
    (SELECT course_id FROM courses WHERE course_code = 'AI201'), 'B+'
);
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026ECE006'),
    (SELECT course_id FROM courses WHERE course_code = 'EC401'), 'A'
);
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026ECE007'),
    (SELECT course_id FROM courses WHERE course_code = 'EC401'), 'NA'
);
INSERT INTO enrollments (student_id, course_id, grade) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026MEC008'),
    (SELECT course_id FROM courses WHERE course_code = 'ME204'), 'A'
);

-- 6. Smart Attendance (Today and past 4 days for rich dashboard analytics)
-- Today (SYSDATE)
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE001'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'),
    TRUNC(SYSDATE), 'Present', SYSTIMESTAMP - INTERVAL '2' HOUR
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE002'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'),
    TRUNC(SYSDATE), 'Present', SYSTIMESTAMP - INTERVAL '115' MINUTE
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE003'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'),
    TRUNC(SYSDATE), 'Late', SYSTIMESTAMP - INTERVAL '100' MINUTE
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026DSA004'),
    (SELECT course_id FROM courses WHERE course_code = 'AI201'),
    TRUNC(SYSDATE), 'Present', SYSTIMESTAMP - INTERVAL '90' MINUTE
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026DSA005'),
    (SELECT course_id FROM courses WHERE course_code = 'AI201'),
    TRUNC(SYSDATE), 'Absent', SYSTIMESTAMP - INTERVAL '85' MINUTE
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026ECE006'),
    (SELECT course_id FROM courses WHERE course_code = 'EC401'),
    TRUNC(SYSDATE), 'Present', SYSTIMESTAMP - INTERVAL '70' MINUTE
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026MEC008'),
    (SELECT course_id FROM courses WHERE course_code = 'ME204'),
    TRUNC(SYSDATE), 'Present', SYSTIMESTAMP - INTERVAL '60' MINUTE
);

-- Yesterday (SYSDATE - 1)
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE001'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'),
    TRUNC(SYSDATE - 1), 'Present', SYSTIMESTAMP - INTERVAL '1' DAY
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE002'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'),
    TRUNC(SYSDATE - 1), 'Present', SYSTIMESTAMP - INTERVAL '1' DAY
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE003'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'),
    TRUNC(SYSDATE - 1), 'Absent', SYSTIMESTAMP - INTERVAL '1' DAY
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026DSA004'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'),
    TRUNC(SYSDATE - 1), 'Present', SYSTIMESTAMP - INTERVAL '1' DAY
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026ECE007'),
    (SELECT course_id FROM courses WHERE course_code = 'EC401'),
    TRUNC(SYSDATE - 1), 'Late', SYSTIMESTAMP - INTERVAL '1' DAY
);

-- 2 days ago (SYSDATE - 2)
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE001'),
    (SELECT course_id FROM courses WHERE course_code = 'CS302'),
    TRUNC(SYSDATE - 2), 'Present', SYSTIMESTAMP - INTERVAL '2' DAY
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE002'),
    (SELECT course_id FROM courses WHERE course_code = 'CS302'),
    TRUNC(SYSDATE - 2), 'Late', SYSTIMESTAMP - INTERVAL '2' DAY
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026DSA004'),
    (SELECT course_id FROM courses WHERE course_code = 'AI201'),
    TRUNC(SYSDATE - 2), 'Present', SYSTIMESTAMP - INTERVAL '2' DAY
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026DSA005'),
    (SELECT course_id FROM courses WHERE course_code = 'AI201'),
    TRUNC(SYSDATE - 2), 'Present', SYSTIMESTAMP - INTERVAL '2' DAY
);

-- 3 days ago (SYSDATE - 3)
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE001'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'),
    TRUNC(SYSDATE - 3), 'Present', SYSTIMESTAMP - INTERVAL '3' DAY
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026CSE003'),
    (SELECT course_id FROM courses WHERE course_code = 'CS301'),
    TRUNC(SYSDATE - 3), 'Present', SYSTIMESTAMP - INTERVAL '3' DAY
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026ECE006'),
    (SELECT course_id FROM courses WHERE course_code = 'EC401'),
    TRUNC(SYSDATE - 3), 'Absent', SYSTIMESTAMP - INTERVAL '3' DAY
);
INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time) VALUES (
    (SELECT student_id FROM students WHERE enrollment_no = 'SC2026MEC008'),
    (SELECT course_id FROM courses WHERE course_code = 'ME204'),
    TRUNC(SYSDATE - 3), 'Present', SYSTIMESTAMP - INTERVAL '3' DAY
);

COMMIT;
