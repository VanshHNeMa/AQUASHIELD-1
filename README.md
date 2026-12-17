# AquaShield — AI-Based Disease Prediction & Early Warning System

AquaShield is a smart, real-time health surveillance and early warning platform designed to monitor and predict water-borne disease outbreaks in vulnerable communities, with special focus on the Northeastern Region (NER) of India. 

The system integrates localized health symptom reporting with environmental water-quality metrics to run AI-powered predictive models, alerting public health officials and community workers before an outbreak escalates.

---

## 🚀 Key Features

### 1. Real-Time Surveillance & Hotspot Mapping
- **Interactive Disease Map**: Visualizes active cases, water source safety, and high-risk hotspots using React-Leaflet.
- **District Analytics**: View disease distributions, weekly trends, and critical parameters per district.

### 2. AI-Powered Disease Prediction
- **CatBoost Classifier**: Predicts potential water-borne diseases (Cholera, Typhoid, Diarrhea, Hepatitis A) based on localized environmental data (pH, turbidity, TDS, chlorine levels) and symptoms.
- **FastAPI Inference**: Serves low-latency predictions via REST endpoints.

### 3. Dual-Channel Reporting
- **Symptom Reporting**: Interactive forms for ASHA workers to register patient cases on the field.
- **Community Self-Reporting**: Easy-to-use form allowing local community members to self-report symptoms and submit water source updates.

### 4. Interactive AI Chatbot
- Built-in community medical assistant providing preventive safety guidelines, emergency protocols, and localized disease mapping explanations.

### 5. Multilingual Support
- Out-of-the-box support for English and Hindi (extensible for regional tribal languages) using `i18next`.

---

## 🛠 Technology Stack

### **Frontend**
- **Core**: React 19, TypeScript
- **UI & Styling**: Ant Design (`antd`), Framer Motion, Vanilla CSS
- **Data Visualization**: Recharts & Chart.js
- **Routing**: React Router v7
- **Maps**: Leaflet & React-Leaflet

### **Backend**
- **Core**: FastAPI, Python 3.11
- **Database**: MongoDB (async connections using Motor)
- **Authentication**: JWT, bcrypt password hashing

### **Machine Learning**
- **Model**: CatBoost Classifier
- **Preprocessing & Training**: Pandas, NumPy, Scikit-Learn, Joblib

---

## 🏗 Directory Structure

```text
AquaShield/
├── backend/                  # FastAPI Backend Server
│   ├── auth/                 # Authentication dependencies & routes
│   ├── models/               # Joblib models used by predictor
│   ├── routes/               # FastAPI route controllers
│   ├── services/             # Predictor service & MongoDB client
│   ├── app.py                # Main server entrypoint
│   └── requirements.txt      # Python dependencies
├── nirogya-ml/               # Machine Learning Pipeline
│   ├── dataset/              # Training & processed data CSVs
│   ├── models/               # Trained joblib files output
│   ├── preprocess.py         # Data preprocessing script
│   └── train_model.py        # Model training script (CatBoost)
├── public/                   # React Static Assets
│   └── images/               # App imagery & assets
├── src/                      # React Frontend Source
│   ├── api/                  # API clients
│   ├── components/           # Reusable UI components
│   ├── contexts/             # Auth & Language React Contexts
│   ├── locales/              # English & Hindi translations
│   └── pages/                # Page views (Dashboard, Map, alerts, etc.)
├── package.json              # React configuration
├── tsconfig.json             # TypeScript configuration
└── README.md                 # Project README
```

---

## 📦 Getting Started

### Prerequisites
- **Node.js** (v18 or higher)
- **Python 3.11**
- **MongoDB** running locally or on MongoDB Atlas

---

### Step 1: Clone the Repository & Configure Ports
Rename/edit the `.env` file in the root directory to set up the frontend port:
```env
# Frontend Server Port
PORT=3002

# API Credentials
REACT_APP_GOOGLE_MAPS_API_KEY=your_google_maps_key
REACT_APP_NEWS_API_KEY=your_news_api_key
```

Configure the backend `.env` file inside `/backend/.env`:
```env
MONGODB_URI=mongodb://localhost:27017/nirogya
JWT_SECRET_KEY=your-secret-key-here
POLL_INTERVAL_SECONDS=5
```

---

### Step 2: Setup Frontend
1. Install node modules:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm start
   ```
   The React application will be available at **[http://localhost:3002](http://localhost:3002)**.

---

### Step 3: Setup Backend
1. Create a virtual environment using Python 3.11:
   ```bash
   py -3.11 -m venv backend/venv
   ```
2. Activate the virtual environment:
   - **Windows (PowerShell)**:
     ```powershell
     .\backend\venv\Scripts\Activate.ps1
     ```
   - **macOS/Linux**:
     ```bash
     source backend/venv/bin/activate
     ```
3. Install dependencies:
   ```bash
   pip install -r backend/requirements.txt
   pip install python-multipart email-validator "pydantic[email]" "PyJWT[crypto]" passlib[bcrypt] bcrypt==4.0.1
   ```
4. Run the FastAPI server:
   ```bash
   uvicorn backend.app:app --reload --port 8000
   ```
   The API will start at **[http://localhost:8000](http://localhost:8000)** and full docs will be available at **[http://localhost:8000/docs](http://localhost:8000/docs)**.

---

## 📈 ML Pipeline Workflow
To retrain the CatBoost classifier model:
1. Install the ML dependencies:
   ```bash
   python -m pip install -r nirogya-ml/requirements.txt
   ```
2. From the repository root, run preprocessing:
   ```bash
   python preprocess.py
   ```
3. Run model training:
   ```bash
   python nirogya-ml/train_model.py
   ```
   The newly trained model file (`disease_prediction_model.joblib`) and labels (`label_encoder.joblib`) will be saved into the `nirogya-ml/models` directory, which can then be copied to `backend/models` for active serving.

---

## 🤝 Contact & Support
For any queries, feature requests, or deployment support, please open an issue in the project repository or reach out to the project developers.

**AquaShield** — *Safeguarding community health through predictive technology.*