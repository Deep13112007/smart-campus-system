require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');
const { oracledb, withTransaction, closePool } = require('../src/config/db');

const DEFAULT_PDF_PATH = path.resolve(__dirname, '..', '..', 'DF(BE0300071)_Result.pdf');
const DEPARTMENT_NAME = 'Computer Engineering';
const SEMESTER = 3;
const PDF_COURSE = {
  course_code: 'BE0300071',
  course_name: 'Digital Fundamentals',
  credits: 4,
};

// Complete 90-student dataset extracted from DF(BE0300071)_Result.pdf (Pages 1-3)
// Used as fallback if DF(BE0300071)_Result.pdf is not present on disk in the root folder.
const EMBEDDED_PDF_STUDENTS = [
  { srNo: 1, enrollment_no: '240140107004', full_name: 'BARIA SHILPANBHAI RAMANBHAI', marks: 'AB', remarks: 'Fail' },
  { srNo: 2, enrollment_no: '240140107008', full_name: 'DAMOR DEVANG PRAVINBHAI', marks: '2', remarks: 'Fail' },
  { srNo: 3, enrollment_no: '250140107001', full_name: 'ANIRUDDH', marks: '7', remarks: 'Fail' },
  { srNo: 4, enrollment_no: '250140107002', full_name: 'BABAR AADITYA RAJARAM', marks: '20', remarks: 'Pass' },
  { srNo: 5, enrollment_no: '250140107003', full_name: 'BADRESHIA MANASVI GUNVANTBHAI', marks: '5', remarks: 'Fail' },
  { srNo: 6, enrollment_no: '250140107004', full_name: 'BHAGCHANDANI BHAVESHKUMAR MANOJ', marks: '19', remarks: 'Pass' },
  { srNo: 7, enrollment_no: '250140107005', full_name: 'CHAUDHARI SHIVANGKUMAR RAKESHBHAI', marks: '5', remarks: 'Fail' },
  { srNo: 8, enrollment_no: '250140107006', full_name: 'CHAUHAN DIXA MAHESHKUMAR', marks: '2', remarks: 'Fail' },
  { srNo: 9, enrollment_no: '250140107007', full_name: 'CHAUHAN JAYENDRA HIMANSHU', marks: '3', remarks: 'Fail' },
  { srNo: 10, enrollment_no: '250140107008', full_name: 'CHHUCHHAR KISHAN KHIMABHAI', marks: '1', remarks: 'Fail' },
  { srNo: 11, enrollment_no: '250140107009', full_name: 'DANDGAVHAL BHAVESH AANAND', marks: '12', remarks: 'Pass' },
  { srNo: 12, enrollment_no: '250140107010', full_name: 'DHUM GAURAVBHAI VITHTHALBHAI', marks: '2', remarks: 'Fail' },
  { srNo: 13, enrollment_no: '250140107011', full_name: 'DHYEYKUMAR TANDEL', marks: '19', remarks: 'Pass' },
  { srNo: 14, enrollment_no: '250140107012', full_name: 'Diya Amit Patel', marks: '22', remarks: 'Pass' },
  { srNo: 15, enrollment_no: '250140107013', full_name: 'GAJJAR NEEL RAKESHKUMAR', marks: '15', remarks: 'Pass' },
  { srNo: 16, enrollment_no: '250140107014', full_name: 'GHANCHI SUBHAN IQBALBHAI', marks: '3', remarks: 'Fail' },
  { srNo: 17, enrollment_no: '250140107015', full_name: 'GURJAR DEEPKUMAR JITENDRAKUMAR', marks: '17', remarks: 'Pass' },
  { srNo: 18, enrollment_no: '250140107016', full_name: 'JAKHANIYA KHUSHI INDUBHAI', marks: '9', remarks: 'Fail' },
  { srNo: 19, enrollment_no: '250140107017', full_name: 'JHA PRABINKUMAR VINAY', marks: '19', remarks: 'Pass' },
  { srNo: 20, enrollment_no: '250140107018', full_name: 'JHANVI TANDEL', marks: '19', remarks: 'Pass' },
  { srNo: 21, enrollment_no: '250140107019', full_name: 'JIKADRA RUSHITA GIRISHBHAI', marks: '4', remarks: 'Fail' },
  { srNo: 22, enrollment_no: '250140107020', full_name: 'KAKADE PARTH VIVEKBHAI', marks: '8', remarks: 'Fail' },
  { srNo: 23, enrollment_no: '250140107021', full_name: 'KAPTAN RUCHIKA VINODKUMAR', marks: '4', remarks: 'Fail' },
  { srNo: 24, enrollment_no: '250140107022', full_name: 'KHALASI DATTKUMAR ROHITBHAI', marks: '1', remarks: 'Fail' },
  { srNo: 25, enrollment_no: '250140107023', full_name: 'KHIRASARIYA DAKSHKUMAR JITENDAR', marks: '13', remarks: 'Pass' },
  { srNo: 26, enrollment_no: '250140107024', full_name: 'Laxmipriya Sahoo', marks: '18', remarks: 'Pass' },
  { srNo: 27, enrollment_no: '250140107025', full_name: 'MANDORA PRAPTIBEN DASHRATHSINH', marks: '8', remarks: 'Fail' },
  { srNo: 28, enrollment_no: '250140107026', full_name: 'MANSURI ANJUM INAYATHUSEN', marks: '27', remarks: 'Pass' },
  { srNo: 29, enrollment_no: '250140107027', full_name: 'MISHRA AYUSH MITHILESH', marks: '12', remarks: 'Pass' },
  { srNo: 30, enrollment_no: '250140107028', full_name: 'MISTRY GAUTAM PRADEEP', marks: '6', remarks: 'Fail' },
  { srNo: 31, enrollment_no: '250140107029', full_name: 'MISTRY SHIV HEMANTKUMAR', marks: '13', remarks: 'Pass' },
  { srNo: 32, enrollment_no: '250140107030', full_name: 'NIV HIRAK SHAH', marks: 'AB', remarks: 'Fail' },
  { srNo: 33, enrollment_no: '250140107031', full_name: 'PANDAV ABHISHEK', marks: '6', remarks: 'Fail' },
  { srNo: 34, enrollment_no: '250140107032', full_name: 'PARMAR AJAY KISHORBHAI', marks: '10', remarks: 'Fail' },
  { srNo: 35, enrollment_no: '250140107033', full_name: 'PARMAR MANSIBEN RAJESHKUMAR', marks: '9', remarks: 'Fail' },
  { srNo: 36, enrollment_no: '250140107034', full_name: 'PATEL ANSH RAJENDRAKUMAR', marks: '4', remarks: 'Fail' },
  { srNo: 37, enrollment_no: '250140107035', full_name: 'PATEL DHRUVKUMAR NITINKUMAR', marks: '2', remarks: 'Fail' },
  { srNo: 38, enrollment_no: '250140107036', full_name: 'PATEL DIYA PRAKASHBHAI', marks: '10', remarks: 'Fail' },
  { srNo: 39, enrollment_no: '250140107037', full_name: 'PATEL KRISHA BHARATBHAI', marks: '9', remarks: 'Fail' },
  { srNo: 40, enrollment_no: '250140107038', full_name: 'PATEL KRUSHAKRAJ MAHESHKUMAR', marks: '12', remarks: 'Pass' },
  { srNo: 41, enrollment_no: '250140107039', full_name: 'PATEL MAHAMMED SUHAN', marks: '8', remarks: 'Fail' },
  { srNo: 42, enrollment_no: '250140107040', full_name: 'PATEL MEET KIRANKUMAR', marks: '3', remarks: 'Fail' },
  { srNo: 43, enrollment_no: '250140107041', full_name: 'PATEL MEGH SHAILESHKUMAR', marks: '8', remarks: 'Fail' },
  { srNo: 44, enrollment_no: '250140107042', full_name: 'PATEL NEELKUMAR SHAILESHBHAI', marks: '6', remarks: 'Fail' },
  { srNo: 45, enrollment_no: '250140107043', full_name: 'PATEL OVES ZAHIRUDDIN', marks: '10', remarks: 'Fail' },
  { srNo: 46, enrollment_no: '250140107044', full_name: 'PATEL RAHULBHAI DILIPBHAI', marks: '1', remarks: 'Fail' },
  { srNo: 47, enrollment_no: '250140107045', full_name: 'PATEL RAIYAN HARUNBHAI', marks: '12', remarks: 'Pass' },
  { srNo: 48, enrollment_no: '250140107046', full_name: 'PAWAR KISHOR CHANDRAKANT', marks: '15', remarks: 'Pass' },
  { srNo: 49, enrollment_no: '250140107047', full_name: 'PRADHAN OMKAR', marks: '6', remarks: 'Fail' },
  { srNo: 50, enrollment_no: '250140107049', full_name: 'RANA MEET NARESHBHAI', marks: '3', remarks: 'Fail' },
  { srNo: 51, enrollment_no: '250140107050', full_name: 'SAIYED FATIMA', marks: '7', remarks: 'Fail' },
  { srNo: 52, enrollment_no: '250140107051', full_name: 'SAIYED MAHAMMADSAHIL MAHAMMADFARUK', marks: '6', remarks: 'Fail' },
  { srNo: 53, enrollment_no: '250140107052', full_name: 'SETIYAR PARTH SUBRAMANYAM', marks: '19', remarks: 'Pass' },
  { srNo: 54, enrollment_no: '250140107053', full_name: 'SHAH PRATIK DHANANJAY', marks: '19', remarks: 'Pass' },
  { srNo: 55, enrollment_no: '250140107054', full_name: 'Shah Samarth Rupeshbhai', marks: '9', remarks: 'Fail' },
  { srNo: 56, enrollment_no: '250140107055', full_name: 'SHAIKH MAHMED RAIYAN BASIR', marks: '8', remarks: 'Fail' },
  { srNo: 57, enrollment_no: '250140107056', full_name: 'SHIV PARASKUMAR PRAJAPATI', marks: '6', remarks: 'Fail' },
  { srNo: 58, enrollment_no: '250140107057', full_name: 'SINGH ARJUNKUMAR DILIP', marks: '2', remarks: 'Fail' },
  { srNo: 59, enrollment_no: '250140107058', full_name: 'SINGH PIYUSHKUMAR RAVIKANTSINGH', marks: '13', remarks: 'Pass' },
  { srNo: 60, enrollment_no: '250140107059', full_name: 'SOLANKI JAGRATBHAI ASHOKBHAI', marks: '9', remarks: 'Fail' },
  { srNo: 61, enrollment_no: '250140107060', full_name: 'SOLANKI JASH BANKIMCHANDRA', marks: '3', remarks: 'Fail' },
  { srNo: 62, enrollment_no: '250140107061', full_name: 'SONVANE ROSHANIBEN GANESHBHAI', marks: '4', remarks: 'Fail' },
  { srNo: 63, enrollment_no: '250140107062', full_name: 'SURTI SHAHID ILIYAS', marks: '14', remarks: 'Pass' },
  { srNo: 64, enrollment_no: '250140107063', full_name: 'Sushant Koul', marks: '1', remarks: 'Fail' },
  { srNo: 65, enrollment_no: '250140107064', full_name: 'SUTARIYA HARDIKA LALITCHANDRA', marks: '9', remarks: 'Fail' },
  { srNo: 66, enrollment_no: '250140107065', full_name: 'TANDEL NIKI CHHAGANBHAI', marks: '7', remarks: 'Fail' },
  { srNo: 67, enrollment_no: '250140107066', full_name: 'TANDEL PANKTIBEN BHUPINBHAI', marks: '10', remarks: 'Fail' },
  { srNo: 68, enrollment_no: '250140107067', full_name: 'TANDEL RAGEE RAJESHBHAI', marks: '3', remarks: 'Fail' },
  { srNo: 69, enrollment_no: '250140107068', full_name: 'THAKOR DHARMARAJSINH SURVIRSINH', marks: 'AB', remarks: 'Fail' },
  { srNo: 70, enrollment_no: '250140107069', full_name: 'VALVI SWEETYBEN SURESHBHAI', marks: '0', remarks: 'Fail' },
  { srNo: 71, enrollment_no: '250140107070', full_name: 'VASAVA ANISHABEN JITESHBHAI', marks: '5', remarks: 'Fail' },
  { srNo: 72, enrollment_no: '250140107071', full_name: 'VASAVA MAYURKUMAR PRAVINBHAI', marks: '4', remarks: 'Fail' },
  { srNo: 73, enrollment_no: '250140107072', full_name: 'VASAVA NIYATIBEN SANJAYBHAI', marks: '3', remarks: 'Fail' },
  { srNo: 74, enrollment_no: '250140107073', full_name: 'VASAVA RUSHIKKUMAR VIJAYBHAI', marks: '7', remarks: 'Fail' },
  { srNo: 75, enrollment_no: '250140107074', full_name: 'VIDHI JASHVANTBHAI GAMIT', marks: '6', remarks: 'Fail' },
  { srNo: 76, enrollment_no: '250140107075', full_name: 'YAGYARTH', marks: '9', remarks: 'Fail' },
  { srNo: 77, enrollment_no: 'D2D-1', full_name: 'ATTARDE RAHUL GANESH', marks: '5', remarks: 'Fail' },
  { srNo: 78, enrollment_no: 'D2D-2', full_name: 'KAYASTH MAHIMA HITESHKUMAR', marks: '5', remarks: 'Fail' },
  { srNo: 79, enrollment_no: 'D2D-3', full_name: 'VASAVA DARSHANABEN PRAVINBHAI', marks: '4', remarks: 'Fail' },
  { srNo: 80, enrollment_no: 'D2D-4', full_name: 'PATEL PRIYANSI SHAILESHBHAI', marks: '10', remarks: 'Fail' },
  { srNo: 81, enrollment_no: 'D2D-5', full_name: 'RAMANI DRASHTI JAYESHBHAI', marks: '13', remarks: 'Pass' },
  { srNo: 82, enrollment_no: 'D2D-6', full_name: 'VALA KRISHNABEN ASHOKBHAI', marks: '12', remarks: 'Pass' },
  { srNo: 83, enrollment_no: 'D2D-7', full_name: 'MAURYA VRUNDA ALOK', marks: '17', remarks: 'Pass' },
  { srNo: 84, enrollment_no: 'D2D-8', full_name: 'RIBADIYA JENISH JAYANTIBHAI', marks: '16', remarks: 'Pass' },
  { srNo: 85, enrollment_no: 'D2D-9', full_name: 'PATEL KHUSHI RINKESHKUMAR', marks: '6', remarks: 'Fail' },
  { srNo: 86, enrollment_no: 'D2D-10', full_name: 'RATHOD PARAM SANJAYBHAI', marks: '2', remarks: 'Fail' },
  { srNo: 87, enrollment_no: 'D2D-11', full_name: 'SOLANKI YASHVI SURYAKANTBHAI', marks: '2', remarks: 'Fail' },
  { srNo: 88, enrollment_no: 'D2D-12', full_name: 'VASAVA DARSHNABEN RAKESHBHAI', marks: '9', remarks: 'Fail' },
  { srNo: 89, enrollment_no: 'D2D-13', full_name: 'BABARIYA HARSHIL MANSUKHBHAI', marks: '13', remarks: 'Pass' },
  { srNo: 90, enrollment_no: 'D2D-14', full_name: 'PANCHAL JAY ANANTBHAI', marks: '12', remarks: 'Pass' },
];

/**
 * Parse student rows from PDF text extracted via pdf-parse.
 */
function parseStudentsFromPdfText(text) {
  const rowPattern = /^\s*(\d+)\s+(\d{12}|D2D-\d+)\s+(.+?)\s+(\d+|AB)\s+(Pass|Fail)\s*$/i;
  const students = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    const match = line.match(rowPattern);
    if (!match) continue;

    students.push({
      srNo: Number(match[1]),
      enrollment_no: match[2].toUpperCase(),
      full_name: match[3].trim(),
      marks: match[4].toUpperCase(),
      remarks: match[5],
    });
  }

  return students;
}

/**
 * Load student records from PDF on disk using pdf-parse, falling back to the
 * extracted DF(BE0300071)_Result.pdf dataset if the PDF is not present in root.
 */
async function loadStudents(pdfPath) {
  if (fs.existsSync(pdfPath)) {
    const buffer = fs.readFileSync(pdfPath);
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      const parsed = parseStudentsFromPdfText(result.text || '');
      if (parsed.length > 0) {
        console.log(`Parsed ${parsed.length} students directly from ${pdfPath} using pdf-parse.`);
        return parsed;
      }
      console.warn(`No student rows matched in ${pdfPath}; falling back to embedded PDF dataset.`);
    } finally {
      await parser.destroy();
    }
  } else {
    console.log(
      `PDF not found at ${pdfPath}; using embedded 90-student dataset extracted from DF(BE0300071)_Result.pdf.`
    );
  }

  return EMBEDDED_PDF_STUDENTS;
}

function mapPdfResultToGrade(marks, remarks) {
  if (marks === 'AB') return 'AB';
  if (remarks === 'Fail') return 'F';
  const score = Number(marks);
  if (score >= 24) return 'A+';
  if (score >= 19) return 'A';
  if (score >= 15) return 'B+';
  if (score >= 12) return 'B';
  return 'C';
}

function pickAttendanceStatus(student, dayOffset) {
  if (student.marks === 'AB' && dayOffset === 0) return 'Absent';
  const selector = (student.srNo + dayOffset * 3) % 10;
  if (selector === 0) return 'Absent';
  if (selector === 1 || selector === 2) return 'Late';
  return 'Present';
}

async function ensureDepartment(tx, deptName) {
  const existing = await tx.execute(
    `SELECT dept_id FROM departments WHERE dept_name = :dept_name`,
    { dept_name: deptName }
  );
  if (existing.rows.length > 0) {
    return existing.rows[0].dept_id;
  }

  const inserted = await tx.execute(
    `INSERT INTO departments (dept_name, hod_name)
     VALUES (:dept_name, NULL)
     RETURNING dept_id INTO :id`,
    {
      dept_name: deptName,
      id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );
  return inserted.outBinds.id[0];
}

async function ensureCourse(tx, course, deptId) {
  const existing = await tx.execute(
    `SELECT course_id FROM courses WHERE course_code = :course_code`,
    { course_code: course.course_code }
  );
  if (existing.rows.length > 0) {
    return existing.rows[0].course_id;
  }

  const inserted = await tx.execute(
    `INSERT INTO courses (course_code, course_name, credits, dept_id, faculty_id)
     VALUES (:course_code, :course_name, :credits, :dept_id, NULL)
     RETURNING course_id INTO :id`,
    {
      course_code: course.course_code,
      course_name: course.course_name,
      credits: course.credits,
      dept_id: deptId,
      id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );
  return inserted.outBinds.id[0];
}

async function upsertStudent(tx, student, deptId) {
  const email = `${student.enrollment_no.toLowerCase()}@student.smartcampus.edu`;
  const rfidUid = `RFID-${student.enrollment_no.toUpperCase()}`;

  const existing = await tx.execute(
    `SELECT student_id FROM students WHERE enrollment_no = :enrollment_no`,
    { enrollment_no: student.enrollment_no }
  );

  if (existing.rows.length > 0) {
    const studentId = existing.rows[0].student_id;
    await tx.execute(
      `UPDATE students
       SET full_name = :full_name,
           semester = :semester,
           dept_id = :dept_id,
           rfid_uid = NVL(rfid_uid, :rfid_uid)
       WHERE student_id = :student_id`,
      {
        student_id: studentId,
        full_name: student.full_name,
        semester: SEMESTER,
        dept_id: deptId,
        rfid_uid: rfidUid,
      }
    );
    return { studentId, inserted: false };
  }

  const inserted = await tx.execute(
    `INSERT INTO students (enrollment_no, full_name, email, semester, dept_id, rfid_uid)
     VALUES (:enrollment_no, :full_name, :email, :semester, :dept_id, :rfid_uid)
     RETURNING student_id INTO :id`,
    {
      enrollment_no: student.enrollment_no,
      full_name: student.full_name,
      email,
      semester: SEMESTER,
      dept_id: deptId,
      rfid_uid: rfidUid,
      id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    }
  );

  return { studentId: inserted.outBinds.id[0], inserted: true };
}

async function ensureEnrollment(tx, studentId, courseId, grade) {
  const existing = await tx.execute(
    `SELECT enrollment_id FROM enrollments WHERE student_id = :student_id AND course_id = :course_id`,
    { student_id: studentId, course_id: courseId }
  );
  if (existing.rows.length > 0) return false;

  await tx.execute(
    `INSERT INTO enrollments (student_id, course_id, grade)
     VALUES (:student_id, :course_id, :grade)`,
    { student_id: studentId, course_id: courseId, grade }
  );
  return true;
}

async function ensureAttendanceRecord(tx, studentId, courseId, dayOffset, status) {
  const existing = await tx.execute(
    `SELECT attendance_id
     FROM smart_attendance
     WHERE student_id = :student_id
       AND course_id = :course_id
       AND TRUNC(attendance_date) = TRUNC(SYSDATE - :day_offset)`,
    { student_id: studentId, course_id: courseId, day_offset: dayOffset }
  );
  if (existing.rows.length > 0) return false;

  await tx.execute(
    `INSERT INTO smart_attendance (student_id, course_id, attendance_date, status, scan_time)
     VALUES (
       :student_id,
       :course_id,
       TRUNC(SYSDATE - :day_offset),
       :status,
       SYSTIMESTAMP - NUMTODSINTERVAL(:day_offset, 'DAY') - NUMTODSINTERVAL(:minute_offset, 'MINUTE')
     )`,
    {
      student_id: studentId,
      course_id: courseId,
      day_offset: dayOffset,
      status,
      minute_offset: (studentId % 45) + 5,
    }
  );
  return true;
}

async function run() {
  const pdfArg = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_PDF_PATH;
  const students = await loadStudents(pdfArg);

  const stats = await withTransaction(async (tx) => {
    const deptId = await ensureDepartment(tx, DEPARTMENT_NAME);
    const pdfCourseId = await ensureCourse(tx, PDF_COURSE, deptId);

    const extraCoursesRes = await tx.execute(
      `SELECT course_id, course_code FROM courses WHERE course_code IN ('CS301', 'CS302') ORDER BY course_code`
    );
    const extraCourseIds = extraCoursesRes.rows.map((row) => row.course_id);

    let studentsInserted = 0;
    let studentsUpdated = 0;
    let enrollmentsInserted = 0;
    let attendanceInserted = 0;

    for (const student of students) {
      const { studentId, inserted } = await upsertStudent(tx, student, deptId);
      if (inserted) studentsInserted += 1;
      else studentsUpdated += 1;

      const pdfGrade = mapPdfResultToGrade(student.marks, student.remarks);
      if (await ensureEnrollment(tx, studentId, pdfCourseId, pdfGrade)) {
        enrollmentsInserted += 1;
      }

      for (const extraCourseId of extraCourseIds) {
        if (await ensureEnrollment(tx, studentId, extraCourseId, 'NA')) {
          enrollmentsInserted += 1;
        }
      }

      // Add sample attendance across today and the past 2 days for BE0300071,
      // plus today's sample scan for one additional enrolled course if available.
      for (const dayOffset of [0, 1, 2]) {
        const status = pickAttendanceStatus(student, dayOffset);
        if (await ensureAttendanceRecord(tx, studentId, pdfCourseId, dayOffset, status)) {
          attendanceInserted += 1;
        }
      }

      if (extraCourseIds.length > 0) {
        const extraStatus = pickAttendanceStatus(student, 3);
        if (await ensureAttendanceRecord(tx, studentId, extraCourseIds[0], 0, extraStatus)) {
          attendanceInserted += 1;
        }
      }
    }

    return {
      totalProcessed: students.length,
      deptId,
      pdfCourseId,
      extraCoursesCount: extraCourseIds.length,
      studentsInserted,
      studentsUpdated,
      enrollmentsInserted,
      attendanceInserted,
    };
  });

  console.log('Import complete:', JSON.stringify(stats, null, 2));
}

run()
  .catch((err) => {
    console.error('PDF student import failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
