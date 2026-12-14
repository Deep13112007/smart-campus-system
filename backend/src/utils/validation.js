const { httpError } = require('./asyncHandler');

const VALID_ROLES = ['admin', 'teacher', 'student'];
const VALID_GRADES = ['NA', 'A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F'];
const GRADE_POINTS = {
  'A+': 10,
  A: 9,
  'B+': 8,
  B: 7,
  'C+': 6,
  C: 5,
  D: 4,
  F: 0,
  NA: null,
};

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidTimeHHMM(val) {
  return typeof val === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(val.trim());
}

function isValidDateYYYYMMDD(val) {
  if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return false;
  const [y, m, d] = val.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function requirePositiveInt(val, label = 'ID') {
  const num = Number(val);
  if (!Number.isInteger(num) || num <= 0) {
    throw httpError(400, `${label} must be a valid positive integer.`);
  }
  return num;
}

function computeGradeFromMarks(marks) {
  if (marks === null || marks === undefined || marks === '') {
    return { marks: null, grade: 'NA', grade_points: null };
  }
  const num = Number(marks);
  if (Number.isNaN(num) || num < 0 || num > 100) {
    throw httpError(400, 'Marks must be a number between 0 and 100.');
  }
  let grade = 'F';
  if (num >= 90) grade = 'A+';
  else if (num >= 80) grade = 'A';
  else if (num >= 75) grade = 'B+';
  else if (num >= 65) grade = 'B';
  else if (num >= 55) grade = 'C+';
  else if (num >= 45) grade = 'C';
  else if (num >= 35) grade = 'D';
  return {
    marks: Number(num.toFixed(2)),
    grade,
    grade_points: GRADE_POINTS[grade],
  };
}

module.exports = {
  VALID_ROLES,
  VALID_GRADES,
  GRADE_POINTS,
  isValidEmail,
  isValidTimeHHMM,
  isValidDateYYYYMMDD,
  requirePositiveInt,
  computeGradeFromMarks,
};
