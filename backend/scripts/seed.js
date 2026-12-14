const path = require('path');
const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../src/config/db');

function formatDateOffset(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

async function seedDatabase({ force = false } = {}) {
  const existingUsers = await query('SELECT COUNT(*)::int AS cnt FROM users');
  if (existingUsers.rows[0].cnt > 0 && !force) {
    return { skipped: true, reason: 'Database already contains seeded records' };
  }

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const teacherHash = await bcrypt.hash('Teacher@123', 10);
  const studentHash = await bcrypt.hash('Student@123', 10);

  await withTransaction(async (tx) => {
    // 1. Departments
    const deptRows = [
      ['CSE', 'Computer Science & Engineering', 'Dr. Ananya Sharma'],
      ['ECE', 'Electronics & Communication', 'Dr. Vikram Patel'],
      ['MECH', 'Mechanical Engineering', 'Dr. Rajesh Nair'],
      ['MBA', 'Management Studies', 'Dr. Priya Iyer'],
    ];
    const deptMap = {};
    for (const [code, name, hod] of deptRows) {
      const res = await tx.query(
        `INSERT INTO departments (dept_code, dept_name, hod_name)
         VALUES ($1, $2, $3) RETURNING dept_id`,
        [code, name, hod]
      );
      deptMap[code] = res.rows[0].dept_id;
    }

    // 2. Faculty / Teachers
    const facultyRows = [
      ['FAC-101', 'Prof. Arvind Mehta', 'teacher@smartcampus.edu', '+91-98101-11001', 'Associate Professor', deptMap.CSE],
      ['FAC-102', 'Dr. Sneha Kulkarni', 'sneha.kulkarni@smartcampus.edu', '+91-98101-11002', 'Professor', deptMap.CSE],
      ['FAC-103', 'Prof. Rohan Verma', 'rohan.verma@smartcampus.edu', '+91-98101-11003', 'Assistant Professor', deptMap.ECE],
      ['FAC-104', 'Dr. Kavita Menon', 'kavita.menon@smartcampus.edu', '+91-98101-11004', 'Professor', deptMap.MECH],
      ['FAC-105', 'Prof. Siddharth Joshi', 'siddharth.joshi@smartcampus.edu', '+91-98101-11005', 'Assistant Professor', deptMap.MBA],
    ];
    const facIds = [];
    for (const row of facultyRows) {
      const res = await tx.query(
        `INSERT INTO faculty (employee_code, name, email, phone, designation, dept_id)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING faculty_id`,
        row
      );
      facIds.push(res.rows[0].faculty_id);
    }

    // 3. Students
    const studentRows = [
      ['CS2024001', 'Aarav Kapoor', 'student@smartcampus.edu', '+91-98201-22001', 4, deptMap.CSE, 'RFID-1001'],
      ['CS2024002', 'Diya Sengupta', 'diya.sengupta@smartcampus.edu', '+91-98201-22002', 4, deptMap.CSE, 'RFID-1002'],
      ['CS2024003', 'Kabir Malhotra', 'kabir.malhotra@smartcampus.edu', '+91-98201-22003', 6, deptMap.CSE, 'RFID-1003'],
      ['CS2024004', 'Meera Krishnan', 'meera.krishnan@smartcampus.edu', '+91-98201-22004', 4, deptMap.CSE, 'RFID-1004'],
      ['EC2024005', 'Ishaan Deshmukh', 'ishaan.deshmukh@smartcampus.edu', '+91-98201-22005', 4, deptMap.ECE, 'RFID-1005'],
      ['EC2024006', 'Nisha Choudhary', 'nisha.choudhary@smartcampus.edu', '+91-98201-22006', 2, deptMap.ECE, 'RFID-1006'],
      ['ME2024007', 'Devansh Tiwari', 'devansh.tiwari@smartcampus.edu', '+91-98201-22007', 6, deptMap.MECH, 'RFID-1007'],
      ['MB2024008', 'Tanya Bansal', 'tanya.bansal@smartcampus.edu', '+91-98201-22008', 2, deptMap.MBA, 'RFID-1008'],
      ['CS2024009', 'Vivaan Rao', 'vivaan.rao@smartcampus.edu', '+91-98201-22009', 6, deptMap.CSE, 'RFID-1009'],
      ['EC2024010', 'Sanya Bhatt', 'sanya.bhatt@smartcampus.edu', '+91-98201-22010', 4, deptMap.ECE, 'RFID-1010'],
    ];
    const stuIds = [];
    for (const row of studentRows) {
      const res = await tx.query(
        `INSERT INTO students (enrollment_no, full_name, email, phone, semester, dept_id, rfid_uid)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING student_id`,
        row
      );
      stuIds.push(res.rows[0].student_id);
    }

    // 4. Users (Admin + Teachers + Students)
    const adminRes = await tx.query(
      `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, 'admin') RETURNING user_id`,
      ['admin@smartcampus.edu', adminHash, 'Campus Administrator']
    );
    const adminUserId = adminRes.rows[0].user_id;

    const teacher1Res = await tx.query(
      `INSERT INTO users (email, password_hash, full_name, role, faculty_id)
       VALUES ($1, $2, $3, 'teacher', $4) RETURNING user_id`,
      ['teacher@smartcampus.edu', teacherHash, 'Prof. Arvind Mehta', facIds[0]]
    );
    const teacherUserId = teacher1Res.rows[0].user_id;

    await tx.query(
      `INSERT INTO users (email, password_hash, full_name, role, faculty_id)
       VALUES ($1, $2, $3, 'teacher', $4)`,
      ['sneha.kulkarni@smartcampus.edu', teacherHash, 'Dr. Sneha Kulkarni', facIds[1]]
    );

    const student1Res = await tx.query(
      `INSERT INTO users (email, password_hash, full_name, role, student_id)
       VALUES ($1, $2, $3, 'student', $4) RETURNING user_id`,
      ['student@smartcampus.edu', studentHash, 'Aarav Kapoor', stuIds[0]]
    );
    const studentUserId = student1Res.rows[0].user_id;

    const student2Res = await tx.query(
      `INSERT INTO users (email, password_hash, full_name, role, student_id)
       VALUES ($1, $2, $3, 'student', $4) RETURNING user_id`,
      ['diya.sengupta@smartcampus.edu', studentHash, 'Diya Sengupta', stuIds[1]]
    );
    const student2UserId = student2Res.rows[0].user_id;

    // 5. Courses
    const courseRows = [
      ['CS301', 'Database Management Systems', 4, 4, deptMap.CSE, facIds[0]],
      ['CS302', 'Operating Systems', 4, 4, deptMap.CSE, facIds[1]],
      ['CS401', 'Distributed Cloud Systems', 3, 6, deptMap.CSE, facIds[0]],
      ['EC201', 'Digital Signal Processing', 4, 4, deptMap.ECE, facIds[2]],
      ['ME301', 'Thermodynamics & Robotics', 3, 6, deptMap.MECH, facIds[3]],
      ['MB102', 'Organizational Analytics', 3, 2, deptMap.MBA, facIds[4]],
    ];
    const courseIds = [];
    for (const row of courseRows) {
      const res = await tx.query(
        `INSERT INTO courses (course_code, course_name, credits, semester, dept_id, faculty_id)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING course_id`,
        row
      );
      courseIds.push(res.rows[0].course_id);
    }

    // 6. Enrollments & Grades
    const enrollmentsData = [
      [stuIds[0], courseIds[0], 92, 'A+', 10.0, 'Top project in relational modeling'],
      [stuIds[0], courseIds[1], 85, 'A', 9.0, 'Strong lab performance'],
      [stuIds[0], courseIds[3], 78, 'B+', 8.0, 'Consistent attendance'],
      [stuIds[1], courseIds[0], 88, 'A', 9.0, 'Excellent SQL optimization'],
      [stuIds[1], courseIds[1], 81, 'A', 9.0, 'Good midterm score'],
      [stuIds[2], courseIds[0], 74, 'B', 7.0, 'Needs improvement in labs'],
      [stuIds[2], courseIds[2], 91, 'A+', 10.0, 'Outstanding cloud architecture'],
      [stuIds[3], courseIds[0], 68, 'C+', 6.0, 'Below 75% attendance caution'],
      [stuIds[3], courseIds[1], 76, 'B+', 8.0, 'Steady progress'],
      [stuIds[4], courseIds[3], 89, 'A', 9.0, 'Strong DSP simulation'],
      [stuIds[5], courseIds[3], 82, 'A', 9.0, 'Good lab reports'],
      [stuIds[6], courseIds[4], 84, 'A', 9.0, 'Solid CAD design'],
      [stuIds[7], courseIds[5], 90, 'A+', 10.0, 'Case study distinction'],
      [stuIds[8], courseIds[2], 79, 'B+', 8.0, 'Good distributed lab'],
      [stuIds[9], courseIds[3], 71, 'B', 7.0, 'Satisfactory'],
    ];
    for (const row of enrollmentsData) {
      await tx.query(
        `INSERT INTO enrollments (student_id, course_id, marks, grade, grade_points, remarks)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        row
      );
    }

    // 7. Rooms
    const roomRows = [
      ['LH-101', 'Turing Lecture Hall', 'Academic Block A', 120, 'Lecture Hall', 'Smart Board, Projector, Dual Mic'],
      ['LAB-204', 'Database & Systems Lab', 'Innovation Wing', 60, 'Lab', '60 Workstations, High-Speed LAN'],
      ['SEM-302', 'Executive Seminar Room', 'Academic Block B', 40, 'Seminar Room', 'Video Conferencing, Whiteboard'],
      ['AUD-01', 'Main Campus Auditorium', 'Central Atrium', 350, 'Auditorium', 'Stage Audio, 4K Laser Projection'],
      ['LAB-108', 'Embedded & DSP Lab', 'Engineering Block C', 45, 'Lab', 'Oscilloscopes, FPGA Kits'],
    ];
    const roomIds = [];
    for (const row of roomRows) {
      const res = await tx.query(
        `INSERT INTO rooms (room_code, room_name, building, capacity, room_type, amenities)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING room_id`,
        row
      );
      roomIds.push(res.rows[0].room_id);
    }

    // 8. Timetable Slots (clash-free)
    const timetableData = [
      [courseIds[0], roomIds[0], facIds[0], 'Mon', '09:00', '10:30'],
      [courseIds[0], roomIds[1], facIds[0], 'Wed', '11:00', '12:30'],
      [courseIds[1], roomIds[0], facIds[1], 'Tue', '09:00', '10:30'],
      [courseIds[1], roomIds[1], facIds[1], 'Thu', '14:00', '15:30'],
      [courseIds[2], roomIds[2], facIds[0], 'Fri', '10:00', '11:30'],
      [courseIds[3], roomIds[4], facIds[2], 'Mon', '11:00', '12:30'],
      [courseIds[4], roomIds[0], facIds[3], 'Thu', '10:00', '11:30'],
      [courseIds[5], roomIds[2], facIds[4], 'Tue', '14:00', '15:30'],
    ];
    for (const row of timetableData) {
      await tx.query(
        `INSERT INTO timetable_slots (course_id, room_id, faculty_id, day_of_week, start_time, end_time)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        row
      );
    }

    // 9. Room Bookings
    const bookingsData = [
      [roomIds[2], teacherUserId, 'DBMS Capstone Project Review', 'Mid-semester team architecture evaluations', formatDateOffset(0), '16:00', '17:30', 'Approved'],
      [roomIds[3], adminUserId, 'Annual AI & Cloud Hackathon Kickoff', 'Opening keynote and team formation', formatDateOffset(1), '10:00', '13:00', 'Approved'],
      [roomIds[1], studentUserId, 'ACM Competitive Coding Practice', 'Student chapter algorithm workshop', formatDateOffset(2), '17:00', '19:00', 'Approved'],
      [roomIds[0], teacherUserId, 'Extra Remedial Session - OS', 'Memory management doubt clearing', formatDateOffset(3), '15:00', '16:30', 'Pending'],
    ];
    for (const row of bookingsData) {
      await tx.query(
        `INSERT INTO room_bookings (room_id, booked_by_user_id, title, purpose, booking_date, start_time, end_time, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        row
      );
    }

    // 10. Multi-day Attendance History (last 6 days + today)
    const attendancePairs = [
      [stuIds[0], courseIds[0]],
      [stuIds[0], courseIds[1]],
      [stuIds[1], courseIds[0]],
      [stuIds[1], courseIds[1]],
      [stuIds[2], courseIds[0]],
      [stuIds[3], courseIds[0]],
      [stuIds[4], courseIds[3]],
      [stuIds[5], courseIds[3]],
    ];
    for (let dayOffset = -6; dayOffset <= 0; dayOffset++) {
      const attDate = formatDateOffset(dayOffset);
      for (let i = 0; i < attendancePairs.length; i++) {
        const [sid, cid] = attendancePairs[i];
        let status = 'Present';
        if (sid === stuIds[3] && dayOffset % 2 === 0) status = 'Absent';
        else if (sid === stuIds[2] && (dayOffset === -3 || dayOffset === -1)) status = 'Absent';
        else if ((i + Math.abs(dayOffset)) % 5 === 0) status = 'Late';

        await tx.query(
          `INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, marked_by_user_id)
           VALUES ($1, $2, $3, $4, $5)`,
          [sid, cid, attDate, status, teacherUserId]
        );
      }
    }

    // 11. Notices / Announcements
    const noticesData = [
      [
        'End-Semester Examination Schedule Published',
        'Final theory and practical exam dates for Semesters 2, 4, and 6 are now finalized. Ensure at least 75% attendance before downloading hall tickets.',
        'Exam',
        'student',
        true,
        adminUserId,
        formatDateOffset(20),
      ],
      [
        'Campus Wi-Fi & Lab Upgrade Maintenance Window',
        'Innovation Wing Lab-204 routers will undergo firmware upgrades this Saturday from 06:00 to 08:00 AM.',
        'Urgent',
        'all',
        true,
        adminUserId,
        formatDateOffset(7),
      ],
      [
        'DBMS Project Submissions Open',
        'Upload your ER diagram, normalized PostgreSQL schema, and live demo link before Friday 18:00.',
        'Academic',
        'student',
        false,
        teacherUserId,
        formatDateOffset(10),
      ],
      [
        'Faculty Grade Moderation Meeting',
        'All course coordinators are requested to review internal marks in Academic Block B Seminar Room.',
        'Academic',
        'teacher',
        false,
        adminUserId,
        formatDateOffset(12),
      ],
      [
        'Smart Campus Tech Fest Registrations',
        'Submit your team proposals for robotics, web engineering, and sustainability tracks by next Wednesday.',
        'Event',
        'all',
        false,
        adminUserId,
        formatDateOffset(15),
      ],
    ];
    for (const row of noticesData) {
      await tx.query(
        `INSERT INTO notices (title, content, category, target_role, is_pinned, author_user_id, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        row
      );
    }

    // 12. Library & Resource Tracking
    const resourcesData = [
      ['BK-9780134', 'Database System Concepts (7th Ed.)', 'Silberschatz, Korth & Sudarshan', 'Book', 'Shelf CS-A1', 8, 6],
      ['BK-9780262', 'Introduction to Algorithms (CLRS)', 'Cormen, Leiserson, Rivest, Stein', 'Book', 'Shelf CS-A2', 6, 5],
      ['BK-9781119', 'Operating System Concepts', 'Silberschatz & Galvin', 'Book', 'Shelf CS-B1', 5, 5],
      ['KIT-FPGA-01', 'Xilinx Artix-7 FPGA Starter Kit', 'Digilent', 'Lab Kit', 'ECE Store-02', 4, 3],
      ['EQP-PROJ-02', 'Portable HDMI Presentation Kit', 'Epson / Campus IT', 'Equipment', 'AV Desk-01', 3, 2],
      ['JRN-IEEE-26', 'IEEE Transactions on Cloud Computing', 'IEEE Press', 'Journal', 'Periodicals-04', 4, 4],
    ];
    const resourceIds = [];
    for (const row of resourcesData) {
      const res = await tx.query(
        `INSERT INTO library_resources (code, title, author_or_vendor, category, location_shelf, total_copies, available_copies)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING resource_id`,
        row
      );
      resourceIds.push(res.rows[0].resource_id);
    }

    const loansData = [
      [resourceIds[0], studentUserId, adminUserId, formatDateOffset(10), null, 'Borrowed'],
      [resourceIds[0], student2UserId, adminUserId, formatDateOffset(8), null, 'Borrowed'],
      [resourceIds[1], studentUserId, adminUserId, formatDateOffset(12), null, 'Borrowed'],
      [resourceIds[3], teacherUserId, adminUserId, formatDateOffset(5), null, 'Borrowed'],
      [resourceIds[4], teacherUserId, adminUserId, formatDateOffset(3), null, 'Borrowed'],
      [resourceIds[2], studentUserId, adminUserId, formatDateOffset(-2), formatDateOffset(-3), 'Returned'],
    ];
    for (const row of loansData) {
      await tx.query(
        `INSERT INTO resource_loans (resource_id, borrower_user_id, issued_by_user_id, due_date, returned_at, status)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        row
      );
    }
  });

  return { skipped: false };
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const { initPool, closePool } = require('../src/config/db');
  const force = process.argv.includes('--force');

  initPool()
    .then(() => seedDatabase({ force }))
    .then((res) => {
      console.log(res.skipped ? `Seed skipped: ${res.reason}` : 'Seed completed successfully.');
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}

module.exports = { seedDatabase };
