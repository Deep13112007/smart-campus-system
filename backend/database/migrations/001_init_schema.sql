-- Smart Campus Management System
-- Native PostgreSQL Schema (Normalized with Constraints & Indexes)

CREATE TABLE IF NOT EXISTS departments (
    dept_id SERIAL PRIMARY KEY,
    dept_code VARCHAR(20) NOT NULL UNIQUE,
    dept_name VARCHAR(100) NOT NULL UNIQUE,
    hod_name VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS faculty (
    faculty_id SERIAL PRIMARY KEY,
    employee_code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    phone VARCHAR(30),
    designation VARCHAR(60),
    dept_id INTEGER REFERENCES departments(dept_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS students (
    student_id SERIAL PRIMARY KEY,
    enrollment_no VARCHAR(30) NOT NULL UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    phone VARCHAR(30),
    semester INTEGER NOT NULL DEFAULT 1 CHECK (semester BETWEEN 1 AND 8),
    dept_id INTEGER REFERENCES departments(dept_id) ON DELETE SET NULL,
    rfid_uid VARCHAR(50) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    user_id SERIAL PRIMARY KEY,
    email VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
    student_id INTEGER UNIQUE REFERENCES students(student_id) ON DELETE SET NULL,
    faculty_id INTEGER UNIQUE REFERENCES faculty(faculty_id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS courses (
    course_id SERIAL PRIMARY KEY,
    course_code VARCHAR(20) NOT NULL UNIQUE,
    course_name VARCHAR(120) NOT NULL,
    credits INTEGER NOT NULL CHECK (credits BETWEEN 1 AND 10),
    semester INTEGER NOT NULL DEFAULT 1 CHECK (semester BETWEEN 1 AND 8),
    dept_id INTEGER NOT NULL REFERENCES departments(dept_id) ON DELETE CASCADE,
    faculty_id INTEGER REFERENCES faculty(faculty_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS enrollments (
    enrollment_id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
    marks NUMERIC(5,2) CHECK (marks IS NULL OR (marks >= 0 AND marks <= 100)),
    grade VARCHAR(5) NOT NULL DEFAULT 'NA' CHECK (grade IN ('NA', 'A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F')),
    grade_points NUMERIC(4,2) CHECK (grade_points IS NULL OR (grade_points >= 0 AND grade_points <= 10)),
    remarks VARCHAR(255),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_enrollment_student_course UNIQUE (student_id, course_id)
);

CREATE TABLE IF NOT EXISTS smart_attendance (
    attendance_id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
    attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(10) NOT NULL CHECK (status IN ('Present', 'Absent', 'Late')),
    marked_by_user_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    scan_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_attendance_student_course_date UNIQUE (student_id, course_id, attendance_date)
);

CREATE TABLE IF NOT EXISTS rooms (
    room_id SERIAL PRIMARY KEY,
    room_code VARCHAR(20) NOT NULL UNIQUE,
    room_name VARCHAR(100) NOT NULL,
    building VARCHAR(80) NOT NULL,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    room_type VARCHAR(30) NOT NULL CHECK (room_type IN ('Lecture Hall', 'Lab', 'Seminar Room', 'Auditorium')),
    amenities VARCHAR(255),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS timetable_slots (
    timetable_id SERIAL PRIMARY KEY,
    course_id INTEGER NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
    room_id INTEGER NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
    faculty_id INTEGER REFERENCES faculty(faculty_id) ON DELETE SET NULL,
    day_of_week VARCHAR(10) NOT NULL CHECK (day_of_week IN ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat')),
    start_time VARCHAR(5) NOT NULL,
    end_time VARCHAR(5) NOT NULL CHECK (end_time > start_time),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS room_bookings (
    booking_id SERIAL PRIMARY KEY,
    room_id INTEGER NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
    booked_by_user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    title VARCHAR(120) NOT NULL,
    purpose VARCHAR(300),
    booking_date DATE NOT NULL,
    start_time VARCHAR(5) NOT NULL,
    end_time VARCHAR(5) NOT NULL CHECK (end_time > start_time),
    status VARCHAR(20) NOT NULL DEFAULT 'Approved' CHECK (status IN ('Approved', 'Pending', 'Rejected', 'Cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notices (
    notice_id SERIAL PRIMARY KEY,
    title VARCHAR(160) NOT NULL,
    content TEXT NOT NULL,
    category VARCHAR(30) NOT NULL DEFAULT 'General' CHECK (category IN ('Academic', 'Exam', 'Event', 'Urgent', 'General')),
    target_role VARCHAR(20) NOT NULL DEFAULT 'all' CHECK (target_role IN ('all', 'student', 'teacher')),
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    author_user_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    expires_at DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS library_resources (
    resource_id SERIAL PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    title VARCHAR(160) NOT NULL,
    author_or_vendor VARCHAR(120) NOT NULL,
    category VARCHAR(30) NOT NULL CHECK (category IN ('Book', 'Journal', 'Lab Kit', 'Equipment')),
    location_shelf VARCHAR(60),
    total_copies INTEGER NOT NULL DEFAULT 1 CHECK (total_copies >= 0),
    available_copies INTEGER NOT NULL DEFAULT 1 CHECK (available_copies >= 0 AND available_copies <= total_copies),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS resource_loans (
    loan_id SERIAL PRIMARY KEY,
    resource_id INTEGER NOT NULL REFERENCES library_resources(resource_id) ON DELETE CASCADE,
    borrower_user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    issued_by_user_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    due_date DATE NOT NULL,
    returned_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL DEFAULT 'Borrowed' CHECK (status IN ('Borrowed', 'Returned', 'Overdue'))
);

-- Indexes for foreign keys and frequent filters
CREATE INDEX IF NOT EXISTS idx_faculty_dept ON faculty(dept_id);
CREATE INDEX IF NOT EXISTS idx_students_dept_sem ON students(dept_id, semester);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_courses_dept_fac ON courses(dept_id, faculty_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON smart_attendance(student_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_course_date ON smart_attendance(course_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_timetable_room_day ON timetable_slots(room_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_timetable_faculty_day ON timetable_slots(faculty_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_bookings_room_date ON room_bookings(room_id, booking_date);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON room_bookings(booked_by_user_id);
CREATE INDEX IF NOT EXISTS idx_notices_target_pinned ON notices(target_role, is_pinned, created_at);
CREATE INDEX IF NOT EXISTS idx_loans_borrower_status ON resource_loans(borrower_user_id, status);
CREATE INDEX IF NOT EXISTS idx_loans_resource ON resource_loans(resource_id);
