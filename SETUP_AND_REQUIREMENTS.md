# AquaShield — Complete Project Setup, Requirements & Reference Guide

This document lists every dependency, environment variable, API/credential requirement, database setup, external integration, and startup command needed to build and run **AquaShield** locally.

---

## 1. System Prerequisites

- **Node.js**: v18 or higher (with `npm`)
- **Python**: **3.11** (recommended for prebuilt `catboost` / `scikit-learn` / `numpy` wheels)
- **MongoDB**: Local MongoDB Community Server (`localhost:27017`), Docker (`mongo:7`), or a MongoDB Atlas cluster

> **Note:** No `Dockerfile`, `docker-compose.yml`, or `.env.example` exists in this repository.

---

## 2. Environment Variables & API Keys

### A. Frontend (Root `.env` — already present in repo)

Create or edit `.env` in the repository root:

| Variable | Service / Purpose | Where to Get It | Required to Boot? |
| :--- | :--- | :--- | :--- |
| `PORT` | React (`react-scripts`) dev server port (`3002` in current `.env`) | Local config | **Optional** (defaults to `3000`) |
| `NODE_ENV` | Node build/runtime mode (`development`) | Local config | **Optional** |
| `REACT_APP_API_URL` | FastAPI backend base URL | Local backend URL | **Optional** (defaults to `http://localhost:8000`, or `http://127.0.0.1:8000` in `src/pages/WaterQuality.tsx`) |
| `REACT_APP_NEWS_API_KEY` (or `REACT_APP_NEWSAPI_KEY`) | **NewsAPI** key used by `src/pages/News.tsx` | Free developer key at [newsapi.org](https://newsapi.org) (a key is already populated in `.env`) | **Optional to boot** (only the `/news` page fails if missing/invalid/rate-limited) |
| `REACT_APP_GOOGLE_MAPS_API_KEY` | Leftover key from earlier Google Maps docs (`GOOGLE_MAPS_SETUP.md`) | Google Cloud Console | **Not used** — `src/pages/Map.tsx` and `src/pages/DiseaseMapping.tsx` use Leaflet + OpenStreetMap |

### B. Backend (`backend/.env` — create manually if overriding defaults)

Loaded by `backend/app.py` (`load_dotenv("backend/.env")`) and `backend/services/mongo_client.py`:

| Variable | Service / Purpose | Where to Get It | Required to Boot? |
| :--- | :--- | :--- | :--- |
| `MONGODB_URI` (or `MONGO_URI`) | MongoDB connection string | Local MongoDB or MongoDB Atlas | **Optional** (defaults to `mongodb://localhost:27017`) |
| `MONGO_DB` (or `DB_NAME`) | MongoDB database name | Local config | **Optional** (defaults to `nirogya_db`) |
| `JWT_SECRET` | Secret key used by `backend/auth/utils.py` to sign/verify JWTs | Generate locally, e.g. `python -c "import secrets; print(secrets.token_hex(32))"` | **Optional to boot** (defaults to `"change-me-to-a-long-secret"`). *Note: `README.md` mentions `JWT_SECRET_KEY`, but the code reads `JWT_SECRET`.* |
| `JWT_ALGORITHM` | JWT signing algorithm | Local config | **Optional** (defaults to `HS256`) |
| `JWT_EXPIRES_MINUTES` | JWT token expiry in minutes | Local config | **Optional** (defaults to `1440` = 24 hours) |
| `MODEL_PATH` | Used only by standalone helper `backend/diagnose_model.py` | Local file path | **Optional** (server always loads `backend/models/disease_prediction_model.joblib`) |

---

## 3. Database & Storage

- **Database Engine:** **MongoDB** (accessed asynchronously via `motor` / `pymongo`; no SQL database or Redis is used).
- **Run MongoDB Locally via Docker:**
  ```powershell
  docker run -d --name nirogya-mongo -p 27017:27017 mongo:7
  ```
- **Collections (auto-created on write in `nirogya_db`):**
  - `users` (unique index on `email`)
  - `asha_workers` (unique index on `user_id`)
  - `symptom_reports`
  - `water_reports`
  - `prediction_reports`
  - `raw_reports`
  - `complaint_reports`
  - `emergency_reports`
- **Migrations & Seeding:**
  - **No migration scripts** are needed or present; MongoDB collections and unique indexes are created automatically by the backend.
  - **Pre-trained ML artifacts** are already committed at:
    - `backend/models/disease_prediction_model.joblib`
    - `backend/models/label_encoder.joblib`
  - **Optional sample case seeding** (posts 30 sample payloads to `POST http://localhost:8000/predict` while backend is running):
    ```powershell
    node test-scripts/add_cases.js
    ```
  - **Admin / Government Account Creation:** Public signup (`POST /api/auth/register`) forces `role: "community_user"`. To access admin/government features (`/government/manage-accounts`), register a user and promote their role in `mongosh`:
    ```javascript
    use nirogya_db
    db.users.updateOne({ email: "your@email.com" }, { $set: { role: "admin" } })
    ```

---

## 4. External Services, APIs & Webhooks

### Services That Require External Setup (Optional)
- **NewsAPI (`https://newsapi.org`):**
  - Called client-side from `src/pages/News.tsx`.
  - Free Developer tier keys work from `localhost` (production domains require a paid NewsAPI plan).
- **Twilio WhatsApp Webhook (`POST /whatsapp/webhook` in `backend/app.py`):**
  - Returns TwiML XML using `twilio.twiml.messaging_response.MessagingResponse` (no Twilio `ACCOUNT_SID` or `AUTH_TOKEN` is required in `.env`).
  - **Local tunnel needed only for live WhatsApp testing:** Run `ngrok http 8000` and configure your Twilio WhatsApp Sandbox incoming webhook to `https://<your-ngrok-domain>/whatsapp/webhook`.

### Services That Work Out of the Box (No Keys Required)
- **Interactive Maps (`src/pages/Map.tsx` & `src/pages/DiseaseMapping.tsx`):** Uses `leaflet` + `react-leaflet` with OpenStreetMap tiles (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`). Dark mode applies a CSS filter to `.leaflet-tile-pane` so no CARTO or Google Maps API key is needed.
- **AI Chatbot (`src/components/AIChatbot.tsx`):** Local rule-based responses (no OpenAI/Gemini key required).
- **AI Disease Prediction (`backend/services/predictor.py`):** Local CatBoost model via `joblib` (no external ML API required).
- **Google Translate Widget (`public/index.html`):** Loads `//translate.google.com/translate_a/element.js` client-side (internet access in browser only).
- **Education Videos (`src/pages/Education.tsx`):** Embedded YouTube URLs.
- **Not Used:** Stripe, OAuth providers, AWS S3, Firebase, SMTP/Email servers.

---

## 5. Exact Local Startup Sequence (Windows PowerShell)

Run these commands from the **repository root** (`Nirogya-AI_Based_Disease_Prediction_and_Early_Warning_System`):

### Step 1: Start MongoDB
Skip if MongoDB is already running locally or you are using MongoDB Atlas:
```powershell
docker run -d --name nirogya-mongo -p 27017:27017 mongo:7
```

### Step 2: Create `backend/.env`
```powershell
@"
MONGODB_URI=mongodb://localhost:27017
MONGO_DB=nirogya_db
JWT_SECRET=replace-with-a-long-random-secret
"@ | Set-Content -Path backend\.env
```

### Step 3: Set Up Python Virtual Environment & Install Backend Dependencies
> **Important:** `backend/requirements.txt` omits the authentication/validation packages imported by `backend/auth/`, so **both** `pip install` commands below are required.
```powershell
py -3.11 -m venv backend\venv
.\backend\venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
pip install python-multipart email-validator "pydantic[email]" "PyJWT[crypto]" passlib[bcrypt] bcrypt==4.0.1
```

### Step 4: Start the FastAPI Backend
Must be run from the **repository root** so `backend.*` imports resolve:
```powershell
uvicorn backend.app:app --reload --port 8000
```
- API root: `http://localhost:8000`
- Swagger docs: `http://localhost:8000/docs`

### Step 5: Install Frontend Dependencies & Start React (in a second terminal)
```powershell
npm install
npm start
```
- Frontend app: `http://localhost:3002` (or `http://localhost:3000` if `PORT` is removed from `.env`)

### Step 6: (Optional) Seed Sample Predictions
```powershell
node test-scripts/add_cases.js
```

---

## 6. Optional ML Retraining Pipeline

To retrain the CatBoost classifier in `nirogya-ml/`:
```powershell
cd nirogya-ml
pip install -r requirements.txt
python train_model.py
```
- `train_model.py` reads `nirogya-ml/dataset/nirogya_training_dataset.csv` and writes `disease_prediction_model.joblib` and `label_encoder.joblib` to `nirogya-ml/models/`. Copy those two files into `backend/models/` to serve the updated model.
- *(Note: `nirogya-ml/preprocess.py` references `./dataset/nirogya_1000_household_dataset.csv`, which is not included in the repository.)*

---

## 7. Known Configuration Notes

- **Relative `/api/...` calls in `DiseaseMapping.tsx` & `src/api/hotspots.ts`:** `package.json` does not have a `"proxy": "http://localhost:8000"` entry. When running the React dev server on `:3002`, relative requests like `/api/hotspots` hit port `3002` instead of `:8000`, so `DiseaseMapping.tsx` falls back to its built-in mock hotspots unless `"proxy": "http://localhost:8000"` is added to `package.json`.
- **Dark Mode Map Tiles:** `src/pages/Map.tsx` previously pointed dark mode to CARTO (`basemaps.cartocdn.com`), which returns `"API KEY REQUIRED"` tiles without a CARTO key. It now uses OpenStreetMap tiles with a CSS dark-mode filter in `src/pages/Map.css`.
