# Smart Campus Management System

A full-stack **Smart Campus Management System** built with **React + Vite + Tailwind CSS**, **Node.js + Express**, and **PostgreSQL**.

## Features

1. **Role-Based Authentication (JWT + bcrypt)**: Admin, Teacher, and Student portals with one-click demo logins and student self-registration.
2. **Student, Teacher & Department Management (CRUD)**: Complete lifecycle management with Digital ID / QR cards, search, filters, and pagination.
3. **Courses, Timetable & Room Booking with Clash Detection**: Weekly academic timetable + classroom/lab reservations with overlap detection against both existing bookings and scheduled classes.
4. **Smart Attendance Tracking & Percentage Reports**: RFID/QR scanner simulator, transactional bulk roll-call, detailed logs, and `<75%` low-attendance alerts.
5. **Grades, Results & Student Dashboard**: Marks (0–100), auto-computed grades & grade points, CGPA calculation, weekly class schedule, and active loans.
6. **Notices & Announcements**: Role-targeted notices with categories (`Academic`, `Exam`, `Event`, `Urgent`, `General`) and pinning.
7. **Library & Resource Tracking**: Catalog of books, journals, and lab equipment with transactional issue/return copy tracking.
8. **Admin Analytics Dashboard**: KPIs, 7-day attendance trend, today's breakdown donut, department enrollment bars, and room utilization charts.
9. **Search, Filters & Pagination**: Server-side parameterized search, filtering, and pagination across all modules.

---

## Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@smartcampus.edu` | `Admin@123` |
| **Teacher** | `teacher@smartcampus.edu` | `Teacher@123` |
| **Student** | `student@smartcampus.edu` | `Student@123` |

*(One-click demo buttons are also available directly on the login screen.)*

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | Express server port | `5000` |
| `NODE_ENV` | `development` or `production` | `production` |
| `DATABASE_URL` | PostgreSQL connection string (Neon / Supabase) | `postgresql://user:pass@host:5432/db?sslmode=require` |
| `JWT_SECRET` | Secret key for signing JWTs (16+ chars) | `your-random-secret-key` |
| `JWT_EXPIRES_IN` | Token expiration window | `7d` |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated or `*` | `https://your-app.vercel.app` |
| `AUTO_MIGRATE` | Auto-run SQL migrations on server boot | `true` |
| `AUTO_SEED` | Auto-seed demo data if `users` table is empty | `true` |

### Frontend (`frontend/.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_URL` | Backend base URL (leave empty when served from same origin) | `https://your-backend.onrender.com` |

---

## Local Setup

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Configure `backend/.env` (copy `backend/.env.example` and set `DATABASE_URL` and `JWT_SECRET`).
3. Run PostgreSQL migrations & seed demo data:
   ```bash
   npm run init-db
   ```
4. Run automated backend tests:
   ```bash
   npm test
   ```
5. Start development servers:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

---

## Deployment

### Option A: Single Render Web Service (Recommended)
Uses [`render.yaml`](render.yaml): builds the React frontend (`frontend/dist`) and serves both `/api/*` and the SPA from Express.
1. Push repository to GitHub.
2. Create a free PostgreSQL database on **Neon** or **Supabase** and copy its `DATABASE_URL`.
3. Create a **Render Web Service** (or Blueprint from `render.yaml`), set `DATABASE_URL` and `JWT_SECRET`, and deploy.

### Option B: Render (Backend) + Vercel (Frontend)
1. Deploy `backend/` as a Render Web Service with `DATABASE_URL`, `JWT_SECRET`, and `CORS_ORIGIN=https://<your-vercel-domain>`.
2. Deploy `frontend/` on Vercel with `VITE_API_URL=https://<your-render-domain>` (`frontend/vercel.json` handles SPA rewrites).
