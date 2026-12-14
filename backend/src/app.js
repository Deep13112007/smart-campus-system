const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { mapPgError } = require('./config/db');
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const studentRoutes = require('./routes/studentRoutes');
const facultyRoutes = require('./routes/facultyRoutes');
const courseRoutes = require('./routes/courseRoutes');
const enrollmentRoutes = require('./routes/enrollmentRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const roomRoutes = require('./routes/roomRoutes');
const noticeRoutes = require('./routes/noticeRoutes');
const libraryRoutes = require('./routes/libraryRoutes');
const dbmsRoutes = require('./routes/dbmsRoutes');

const app = express();

function buildCorsOptions() {
  const raw = process.env.CORS_ORIGIN;
  if (!raw || raw.trim() === '*') {
    return { origin: true, credentials: true };
  }
  const allowed = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowed.includes(origin) || allowed.some((a) => origin.endsWith(a.replace(/^\*/, '')))) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true,
  };
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors(buildCorsOptions()));
app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/dbms', dbmsRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Serve built frontend in single-service production deployments
const frontendDist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  const mapped = mapPgError(err);
  if (mapped.status >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[API Error]', err);
  }
  res.status(mapped.status).json({
    error: mapped.message,
  });
});

module.exports = app;
