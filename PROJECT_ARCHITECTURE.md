# AquaShield (PaaniCare) — How the Project Works & Architecture Guide

This document explains **how AquaShield works end-to-end**, which files are the **main entry points**, the **purpose & USP** of each key file, and **how the Frontend, Backend, ML Model, and MongoDB Atlas connect**.

---

## 1. Big-Picture Data Flow (How Everything Connects)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React + TypeScript)                    │
│  src/index.tsx ─► src/App.tsx (Routes + Auth/Theme/Language Providers)  │
│                                                                         │
│  • Public Pages: Home, About, Contact, Map, News, Login, Register       │
│  • Role-Protected Pages: Dashboard, Report Water Quality,               │
│    Report Symptoms, Disease Mapping, Alerts, Live ML Lab, Admin Panel   │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ HTTP / JSON (Bearer JWT)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     BACKEND (FastAPI + Python 3.11)                     │
│  backend/app.py (Main FastAPI Server + Background Poller + Twilio Bot)  │
│                                                                         │
│  ├── backend/auth/routes.py   (/api/auth/login, /register, /me, /admin) │
│  ├── backend/routes/hotspots.py       (/api/hotspots)                   │
│  ├── backend/routes/district_stats.py (/api/district-disease-stats)     │
│  └── /predict, /report, /water_reports, /whatsapp/webhook               │
└───────────────┬───────────────────────────────────┬─────────────────────┘
                │                                   │
                ▼                                   ▼
┌───────────────────────────────┐   ┌─────────────────────────────────────┐
│   ML ENGINE (CatBoost)        │   │   DATABASE (MongoDB Atlas)          │
│   backend/services/           │   │   backend/services/mongo_client.py  │
│   • predictor.py (CatBoost)   │   │   • users                           │
│   • merger.py (water+symptom) │   │   • water_reports                   │
│   • disease_prediction_model  │   │   • symptom_reports                 │
│     .joblib                   │   │   • prediction_reports              │
│                               │   │   • raw_reports                     │
└───────────────────────────────┘   └─────────────────────────────────────┘
```

---

## 2. Main Entry Points & Their USP

### Backend Main Files

| File | Role | Main Purpose & USP |
|---|---|---|
| `backend/app.py` | **Main Backend Server** | Boots FastAPI, configures CORS, mounts all routers, runs the **background poller** (`poller_loop`), exposes **direct ML prediction** (`POST /predict`), **report ingestion** (`POST /report`), `GET /water_reports`, and the **Twilio WhatsApp Bot** (`POST /whatsapp/webhook`). |
| `backend/services/predictor.py` | **ML Inference Engine** | **Core USP**: Loads the trained **CatBoost** classifier (`disease_prediction_model.joblib`) + `label_encoder.joblib`, builds the exact 17-feature vector (district, location, water source, 8 water metrics, 6 symptom flags), and predicts diseases (`cholera`, `diarrhea`, `gastroenteritis`, `typhoid`). |
| `backend/services/merger.py` | **Report-to-Prediction Pipeline** | **Core USP**: Automatically matches a patient's **symptom report** with the latest **water quality report** at the same location, calls `predict_disease()`, and stores the unified prediction in `prediction_reports`. |
| `backend/services/mongo_client.py` | **Database Layer** | Connects asynchronously via `motor` to MongoDB Atlas (`nirogya_db`) and exports collection handles (`users_col`, `water_col`, `symptom_col`, `prediction_col`, `raw_col`, `asha_col`). |
| `backend/auth/routes.py` & `deps.py` | **Auth & RBAC** | Handles JWT login/registration, built-in **demo accounts** (`admin@paanicare.com`, `asha@paanicare.com`, etc.), `/api/auth/me`, and admin-only ASHA/Government user creation. |
| `backend/routes/hotspots.py` | **Hotspot Aggregation** | MongoDB aggregation pipeline (`GET /api/hotspots`) grouping `prediction_reports` by district, location, and disease with severity & map coordinates. |
| `backend/routes/district_stats.py` | **District Analytics** | Computes 7-day disease counts and outbreak flags (`GET /api/district-disease-stats?district=...`). |

---

### Frontend Main Files

| File | Role | Main Purpose & USP |
|---|---|---|
| `src/App.tsx` | **Main Router & App Shell** | Wraps the app in `AuthProvider`, `ThemeProvider`, and `LanguageProvider`, and defines all public and `<ProtectedRoute>` role-gated routes. |
| `src/contexts/AuthContext.tsx` | **Global Auth State** | Manages JWT tokens (`paanicare-token`), user profile (`paanicare-user`), demo-account fallback, Google social login, and `authHeaders()`. |
| `src/components/ThemeProvider.tsx` & `src/index.css` | **Design System & Dark Mode** | Provides Light Mode (Navy `#174A78`, Sky `#4DA3E8`, `#F4F8FC`) and Charcoal Dark Mode (`#121212`, `#1C1C1E`, `#252529`, `#60A5FA`) via CSS variables + Ant Design tokens. |
| `src/components/Sidebar.tsx` & `Layout.tsx` | **Role-Based Navigation** | Dynamically filters sidebar links based on the logged-in user's role (`admin`, `asha_worker`, `community_user`, etc.) with collapsible drawer support. |
| `src/pages/Login.tsx` & `Register.tsx` | **Auth UI** | Single-screen split layout: Google login + 1-click Demo Accounts on the left, credential form on the right. |
| `src/pages/ReportWaterQuality.tsx` | **Water Reporting** | Submits water measurements to `POST /report` and displays live history from `GET /water_reports`. |
| `src/pages/SymptomReporting.tsx` | **Symptom Reporting** | Submits patient symptoms to `POST /report`, triggering background CatBoost matching. |
| `src/pages/DiseaseMapping.tsx` | **Hotspot Map (USP)** | Visualizes live ML predictions from `GET /api/hotspots` and `GET /api/district-disease-stats` on an interactive Leaflet map + table. |
| `src/pages/Alerts.tsx` | **Early Warning Alerts** | Polls `GET /api/hotspots?threshold=5` to surface high-risk outbreak alerts. |
| `src/pages/GovernmentManagement.tsx` | **Admin Account Control** | Allows `admin` / `government_body` users to provision ASHA Worker and Government accounts via `/api/auth/admin/*`. |

---

## 3. How the Core Workflows Connect

### Workflow A: Report → Background Merge → CatBoost Prediction → Map
1. **ASHA Worker** submits water readings in `ReportWaterQuality.tsx` → `POST /report` saves to `water_reports`.
2. **ASHA Worker** submits patient symptoms for the same `location` in `SymptomReporting.tsx` → `POST /report` saves to `symptom_reports`.
3. `backend/app.py` (`try_match_and_predict`) finds the latest `water_reports` entry for that `location` (case-insensitive) and calls `merger.py` → `predictor.py` (CatBoost).
4. The predicted disease + feature vector is saved to `prediction_reports`.
5. `DiseaseMapping.tsx` calls `GET /api/hotspots` and renders the new prediction on the map and table.

### Workflow B: Direct Live ML Prediction
1. User or Swagger sends `POST /predict` with water + symptom JSON.
2. `backend/app.py` runs `predictor.predict_disease()` immediately and saves the result to `prediction_reports`, returning the predicted disease in the HTTP response.

### Workflow C: Role-Based Authentication
1. `Login.tsx` calls `AuthContext.login()` → `POST /api/auth/login`.
2. `backend/auth/routes.py` verifies credentials (or `DEMO_USERS`), signs a JWT, and returns `access_token` + `user`.
3. `ProtectedRoute.tsx` checks `user.role` against `requiredRole` in `App.tsx`, and `Sidebar.tsx` renders only the menu items allowed for that role.
