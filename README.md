# Insaf Grammar High School — CMS / School ERP

Full-stack school management system for **Insaf Grammar High School**. It covers campus operations across Super Admin, Finance, Teacher, and Student portals: admissions, students, teachers, attendance, fees, payroll, academics, assets, purchases, school leaving, and reports.

---

## Technologies Used

### Frontend (`Frontend/`)
| Technology | Purpose |
|---|---|
| **React 18** | UI components and portals |
| **Vite 5** | Dev server and production build |
| **Tailwind CSS 3** | Styling and responsive layouts |
| **Redux Toolkit** | Auth / app state |
| **React Router DOM 6** | Client-side routing |
| **Axios** | HTTP API client (`/api/v1`, cookies) |
| **jsPDF + html2canvas** | PDF / print exports |
| **SheetJS (xlsx)** | Excel / CSV teacher import |

### Backend (`Backend/`)
| Technology | Purpose |
|---|---|
| **Node.js + Express 4** | REST API (`/api/v1`) |
| **MongoDB + Mongoose 8** | Database and ODM |
| **express-session** | Cookie-based session auth |
| **bcryptjs** | Password hashing (staff users) |
| **multer** | File uploads (photos, documents) |
| **helmet / cors / morgan / dotenv** | Security, CORS, logging, env config |
| **mongodb-memory-server** | In-memory MongoDB fallback (dev) |

### Project tooling
- **npm workspaces** — monorepo (`frontend` + `backend`)
- **concurrently** — run API + UI together
- **nodemon** — backend hot reload

---

## Architecture

```
Insaf-Cms/
├── Frontend/          # React SPA (Vite → port 5173)
├── Backend/           # Express API (port 5000)
├── package.json       # Workspaces + shared scripts
└── README.md
```

- Frontend talks to the API via Axios (`baseURL: /api/v1`, `withCredentials: true`).
- Vite proxies `/api` → `http://localhost:5000`.
- Uploaded files are served under `/api/v1/uploads/...`.
- Super Admin UI lives under `Frontend/src/super-admin`; school Finance / Teacher / Student UIs live under `Frontend/src`.

---

## User Roles & Portals

| Role | Portal | Who uses it |
|---|---|---|
| `SUPER_ADMIN` | Super Admin | Campus administration (Boys / Girls branch) |
| `ACCOUNTANT` | Finance Manager | Fees, purchases, assets, finance reports |
| `TEACHER` | Teacher Portal | Classes, attendance, syllabus, academics |
| `STUDENT` | Student Portal | Own attendance, fees, results, timetable |

Authentication is **session-cookie based** (not JWT), with role checks via middleware (`protect` + `authorize`).

---

## Main Functionalities

### Super Admin
- Dashboard overview and campus branch filter (Boys / Girls)
- **Teachers:** create/manage teachers, assigned classes & sections, attendance, syllabus, duties, time table, activity monitoring
- **Students:** student management, admissions, attendance, roll slips, date sheet, result cards
- **Fees:** fee management, fee refunds, fine management, student portfolios
- School leaving / character certificates
- Furniture & assets inventory
- Payroll (create, track, mark paid)
- System reports (overview, fees, attendance, students, admissions, payroll, etc.)

### Finance Manager
- Dashboard
- Purchase management
- Furniture & assets
- Fee / fine / refund workflows
- Finance reports

### Teacher Portal
- Teacher panel dashboard (filters, stats, academic shortcuts)
- Mark student attendance + attendance reports
- My Classes, class time table, monthly / annual syllabus
- Assigned duties
- Academic records
- Roll no slips, papers, date sheets, result cards
- Teacher reports

### Student Portal
- Personal dashboard (attendance %, fees due, upcoming exams)
- My Attendance calendar + downloadable report
- Fee summary (pending / monthly / exam / fines / refunds)
- Results, date sheet, roll no slip, class time table (when released)

### Cross-cutting capabilities
- Digital teacher / staff signatures on documents
- Photo uploads for students; document uploads for teachers
- PDF / print exports for slips, duties, reports, portfolios
- Excel import for teachers
- Responsive mobile layouts for portals (dashboard, filters, forms, calendars)

---

## Backend Modules (`Backend/src/modules`)

| Module | Responsibility |
|---|---|
| `auth` | Login / logout / session / signatures |
| `dashboard` | Role dashboards and summaries |
| `admissions` | Admission register and workflow |
| `teachers` | Teacher accounts, documents, panel data |
| `teacher-panel` | Classes, attendance, syllabus, duties, academics |
| `teacher-attendance` | Teacher attendance calendar / marking |
| `students` | Students, photos, promote, finance summary, attendance |
| `fees` | Fee assignments, payments, slips |
| `fee-refunds` | Refund requests and status |
| `fines` | Issue, pay, waive fines |
| `payroll` | Salary payroll and reports |
| `reports` | Aggregated school reports |
| `school-leaving` | Leaving / character certificates |
| `timetables` | Campus weekly time tables |
| `academic-documents` | Roll slips, date sheets, result cards release |
| `purchases` | School purchases |
| `assets` | Furniture & equipment inventory |

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure backend environment
Create `Backend/.env` (or copy from your env template) with at least:

```env
MONGO_URI=mongodb://127.0.0.1:27017/school_erp
SESSION_SECRET=your-strong-secret
# Optional first Super Admin seed:
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=your-password
SEED_ADMIN_NAME=Super Admin
```

### 3. Start MongoDB
- Windows service helper: `npm run mongo:start --workspace backend`
- If MongoDB is unavailable in development, the backend can fall back to an in-memory database via `mongodb-memory-server`

### 4. Run the full stack
```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000` (proxied as `/api` from Vite)

### Useful scripts
| Command | Description |
|---|---|
| `npm run dev` | Backend + Frontend together |
| `npm run dev:backend` | API only |
| `npm run dev:frontend` | UI only |
| `npm run build` | Production frontend build |
| `npm start` | Start backend (production) |
| `npm run seed:students --workspace backend` | Seed students (when configured) |

---

## Auth & Security Notes

- Staff login uses email + password + selected role; passwords for users are hashed with **bcrypt**.
- Students log in with portal credentials (admission / roll / login id) when portal access is enabled.
- Sessions are stored in cookies (`httpOnly`); production should use a strong `SESSION_SECRET` and HTTPS.
- Role-based access control protects API routes and portal shells.

---

## License / Ownership

Private school ERP project for Insaf Grammar High School campus operations.
