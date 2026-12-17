# AquaShield (PaaniCare) — Project Context

> **Purpose of this file**: A concise, structured reference for any AI agent or developer onboarding onto the AquaShield codebase.

---

## 1. Project Overview

**AquaShield** (also branded as **PaaniCare**) is a waterborne disease surveillance, water quality monitoring, and community health platform. It combines:
- A **React 19 + TypeScript + Ant Design** frontend with role-based dashboards, interactive disease/water-quality maps (Leaflet), charts (Chart.js / Recharts), and i18n support (`i18next`).
- A **FastAPI + MongoDB** backend with JWT authentication, Twilio WhatsApp bot integration, and an ML disease prediction pipeline (`joblib` / `scikit-learn` / `catboost`).

---

## 2. Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, React Router v7, Ant Design (`antd`), Tailwind/CSS, Leaflet (`react-leaflet`), Chart.js, Recharts, Framer Motion, `i18next`, Axios |
| **Backend** | Python 3.11+, FastAPI, Motor/PyMongo (MongoDB), Pydantic, `python-jose` / JWT, Twilio SDK, NumPy, Joblib |
| **ML** | `disease_prediction_model.joblib`, `label_encoder.joblib` (in `backend/models/`), `nirogya-ml/` |

---

## 3. Repository Structure & File Purposes

### Root Directory
- `package.json` — Frontend dependencies and scripts (`start`, `build`, `test`).
- `tsconfig.json` — TypeScript configuration.
- `.env` / `backend/.env` — Environment variables (API URLs, MongoDB URI, JWT secrets, Twilio keys). **Excluded from Git.**
- `.gitignore` — Ignores `node_modules/`, `.venv/`, `backend/venv/`, `build/`, `.env`, logs, and IDE files.
- `preprocess.py` — Data preprocessing script for ML/dataset preparation.
- `README.md`, `SETUP_AND_REQUIREMENTS.md`, `GOOGLE_MAPS_SETUP.md` — Setup and integration guides.

### Frontend (`src/`)
- `src/App.tsx` — Root router defining public routes (`/`, `/login`, `/register`, `/forgot-password`, `/about`, `/contact`, `/map`, `/gallery`, `/news`) and role-protected routes wrapped in `<ProtectedRoute>`.
- `src/contexts/AuthContext.tsx` — Global authentication state (`user`, `isAuthenticated`, `login`, `socialLogin`, `register`, `logout`, `updateProfile`, `authHeaders`, `fetchProfile`). Includes built-in `DEMO_USERS` fallback when the backend is offline.

#### Components (`src/components/`)
- `Layout.tsx` / `Layout.css` — Authenticated app shell (Header + Sidebar + main content).
- `PublicLayout.tsx` / `PublicLayout.css` — Public pages shell.
- `HomeNavbar.tsx` / `HomeNavbar.css` — Top navigation bar for the landing page.
- `Sidebar.tsx` / `Sidebar.css` — Role-filtered, customizable sidebar navigation (pinning, favorites, theme/font settings).
- `ProtectedRoute.tsx` — Route guard checking `isAuthenticated` and `requiredRole`.
- `Header.tsx`, `Footer.tsx`, `ThemeProvider.tsx`, `ErrorBoundary.tsx`, `LoadingSpinner.tsx`, `AIChatbot.tsx` — Shared UI and utility components.

#### Pages (`src/pages/`)
- `Home.tsx` — Public landing page ("Get Started" -> `/login`).
- `Login.tsx` — Email/password login, 7 one-click Demo Accounts, and Social Login (Google, Facebook, Twitter, GitHub).
- `Register.tsx`, `ForgotPassword.tsx` — Account registration and password recovery.
- `Dashboard.tsx` — Main analytics dashboard.
- `HealthData.tsx` — Health metrics & clinical data (`/health`).
- `WaterQuality.tsx` — Water quality monitoring (`/water-quality`).
- `ReportWaterQuality.tsx` — Water quality reporting & AI prediction (`/ai-prediction`).
- `DiseaseMapping.tsx` — Interactive disease hotspot map (`/disease-mapping`).
- `SymptomReporting.tsx` — ASHA/volunteer symptom reporting (`/report-symptoms`).
- `SelfReport.tsx` — Community self-reporting (`/self-report`).
- `ASHACommunication.tsx` — ASHA & official communication (`/asha-communication`).
- `Alerts.tsx` — Outbreak & water alerts (`/alerts`).
- `Community.tsx`, `CommunityChat.tsx` — Community hub (`/community`).
- `Education.tsx` — Educational resources (`/education`).
- `GovernmentManagement.tsx` — Account control for admins & government bodies (`/government/manage-accounts`).
- `About.tsx`, `Contact.tsx`, `Map.tsx`, `FallbackMap.tsx`, `Gallery.tsx`, `News.tsx` — Public informational pages.

### Backend (`backend/`)
- `backend/app.py` — FastAPI application entry point, CORS middleware, router registration, and Twilio WhatsApp webhook.
- `backend/requirements.txt` — Python dependencies.
- `backend/diagnose_model.py` — Utility to inspect/diagnose the ML model.

#### Auth (`backend/auth/`)
- `routes.py` — `/api/auth/register`, `/api/auth/login` (with built-in `DEMO_USERS` support), `/api/auth/me`, and admin user-creation endpoints.
- `models.py` — Pydantic schemas (`RegisterRequest`, `UserLogin`, `TokenResponse`, `UserOut`, etc.).
- `utils.py` — Password hashing/verification and JWT creation.
- `deps.py` — FastAPI `get_current_user` dependency.

#### Routes (`backend/routes/`)
- `hotspots.py` — Disease/water hotspot endpoints.
- `district_stats.py` — District-level statistics endpoints.

#### Services (`backend/services/`)
- `mongo_client.py` — MongoDB connection and collection handles (`users_col`, `symptom_col`, `water_col`, `prediction_col`, `raw_col`, `complaint_col`, `emergency_col`).
- `predictor.py` — Loads `disease_prediction_model.joblib` and runs disease predictions.
- `merger.py` — Merges symptom + water data and stores predictions.
- `outbreak_service.py` — Outbreak detection and alert logic.

---

## 4. Authentication & Roles (RBAC)

Supported user roles:
- `admin`
- `asha_worker`
- `volunteer`
- `healthcare_worker`
- `district_health_official`
- `government_body`
- `community_user`

Demo accounts (available in both `backend/auth/routes.py` and `src/contexts/AuthContext.tsx`):
- `admin@paanicare.com` / `admin123`
- `asha@paanicare.com` / `asha123`
- `volunteer@paanicare.com` / `volunteer123`
- `healthcare@paanicare.com` / `healthcare123`
- `district@paanicare.com` / `district123`
- `government@paanicare.com` / `government123`
- `user@paanicare.com` / `user123`

---

## 5. Development Commands

### Frontend
```powershell
npm install
npm start          # Runs React dev server on http://localhost:3000
npx tsc --noEmit   # Type-check TypeScript
npm run build      # Production build
```

### Backend
```powershell
# Activate virtual environment (e.g. .venv or backend\venv)
.\.venv\Scripts\activate
pip install -r backend\requirements.txt
uvicorn backend.app:app --reload --port 8000
```
