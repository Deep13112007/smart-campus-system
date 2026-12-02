# Smart Campus Database Management System (DBMS)

A complete full-stack **Smart Campus Database Management System** built with **React + Tailwind CSS**, **Node.js + Express**, and **Oracle Database** (`oracledb` driver).

## Key Features

1. **Dashboard Overview**: Live KPI summary cards (Total Students, Total Faculty, Active Courses, Today's Attendance %) with 7-day attendance trend chart, today's breakdown donut chart, department footprint bars, course attendance health, and recent RFID/QR scans.
2. **Student, Faculty & Department Management (CRUD)**:
   - Full Create, Read, Update, Delete for Students (including `enrollment_no`, `semester` 1–8, `dept_id`, and `rfid_uid` + Digital ID/QR modal).
   - Faculty CRUD linked to Departments with designations and assigned course counts.
   - Department CRUD with HOD assignments.
3. **Course & Enrollment Module**:
   - Create/edit/delete courses and assign faculty inline or via modal.
   - Enroll students into subjects and update grades (`NA`, `A+` through `F`) inline.
4. **Smart RFID / QR Attendance Tracker**:
   - Dedicated RFID & QR scanner simulator (type or one-click tap student smart cards) that records timestamped `Present`, `Late`, or `Absent` entries into `SMART_ATTENDANCE`.
   - Subject & Date bulk roll-call saved in a single Oracle transaction.
   - Per-student attendance summary (%) and detailed attendance log filtering by student, subject, date, and status.
5. **SQL Query Runner / DBMS View**:
   - Pre-built **Live Relational Joins** (`Student + Department + Course + Attendance %`, Department Analytics, Course/Faculty Workload, and `<75% Attendance HAVING Alert`) with SQL display & CSV export.
   - Read-only **Interactive SQL Query Runner** (`SELECT` / `WITH` queries directly against Oracle).
   - **Schema & ER Model** reference showing all 6 Oracle tables, constraints, and live row counts.

---

## Project Structure

```text
smartcampusproject/
├── package.json
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── database/
│   │   ├── schema.sql          # Exact 6-table Oracle DDL
│   │   └── seed.sql            # Sample campus records
│   ├── scripts/
│   │   └── initDb.js           # Node script to create tables & seed Oracle
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/db.js        # oracledb Thin/Thick pool & query helpers
│       ├── controllers/
│       ├── routes/
│       └── utils/
└── frontend/
    ├── package.json
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── App.jsx
        ├── api/client.js
        ├── components/
        └── pages/
```

---

## Quick Start

### 1. Prerequisites
- **Node.js 18+** and **npm**
- **Oracle Database** (e.g., Oracle Database 21c Express Edition — already uses `oracledb` Thin mode out of the box without needing Instant Client)

### 2. Install Dependencies
From the project root:
```bash
npm run install:all
```

### 3. Configure Oracle Credentials
Create `backend/.env` from the example file:
```bash
cp backend/.env.example backend/.env
```
Edit `backend/.env` with your Oracle credentials:
```env
PORT=5000
ORACLE_USER=system
ORACLE_PASSWORD=your_oracle_password
ORACLE_CONNECTION_STRING=localhost:1521/XEPDB1
```
*(If using Oracle 11g XE instead of 19c/21c, set `ORACLE_CONNECTION_STRING=localhost:1521/XE` and uncomment `ORACLE_CLIENT_DIR` for Thick mode.)*

### 4. Initialize Schema & Seed Data
Run the database initialization script:
```bash
npm run init-db
```
To drop and recreate the 6 tables cleanly with fresh seed data:
```bash
npm --prefix backend run init-db -- --reset
```

*(Alternatively, you can run `backend/database/schema.sql` and `backend/database/seed.sql` directly in SQL\*Plus or SQL Developer.)*

### 5. Start Backend & Frontend
Open two terminals from the project root:

Terminal 1 (Express + `oracledb` API on port `5000`):
```bash
npm run dev:backend
```

Terminal 2 (React + Tailwind Vite dev server on port `5173`):
```bash
npm run dev:frontend
```

Open `http://localhost:5173` in your browser.
