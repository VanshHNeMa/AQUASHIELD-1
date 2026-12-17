import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './components/ThemeProvider';
import { LanguageProvider } from './contexts/LanguageContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import PublicLayout from './components/PublicLayout';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import About from './pages/About';
import Contact from './pages/Contact';
import Dashboard from './pages/Dashboard';
import HealthData from './pages/HealthData';
import WaterQuality from './pages/WaterQuality';
import Education from './pages/Education';
import Alerts from './pages/Alerts';
import CommunityChat from './pages/CommunityChat';
import Map from './pages/Map';
import Gallery from './pages/Gallery';
import News from './pages/News';
import DiseaseMapping from './pages/DiseaseMapping';
import ASHACommunication from './pages/ASHACommunication';
import WaterQualityPrediction from './pages/ReportWaterQuality';
import SymptomReporting from './pages/SymptomReporting';
import GovernmentManagement from './pages/GovernmentManagement';
import SelfReport from "./pages/SelfReport";

import './App.css';
import './locales';

function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <LanguageProvider>
          <Router>
            <Routes>

              {/* PUBLIC ROUTES */}
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />

              <Route path="/about" element={<PublicLayout><About /></PublicLayout>} />
              <Route path="/contact" element={<PublicLayout><Contact /></PublicLayout>} />
              <Route path="/map" element={<PublicLayout><Map /></PublicLayout>} />
              <Route path="/gallery" element={<PublicLayout><Gallery /></PublicLayout>} />
              <Route path="/news" element={<PublicLayout><News /></PublicLayout>} />

              {/* COMMUNITY CHAT */}
              <Route path="/community" element={
                <ProtectedRoute>
                  <Layout type="dashboard"><CommunityChat /></Layout>
                </ProtectedRoute>
              } />

              {/* EXISTING ASHA REPORTING */}
              <Route path="/report-symptoms" element={
                <ProtectedRoute requiredRole={["asha_worker"]}>
                  <Layout type="dashboard"><SymptomReporting /></Layout>
                </ProtectedRoute>
              } />

              {/* ⭐ NEW — COMMUNITY SELF REPORTING FEATURE */}
              <Route 
                path="/self-report"
                element={
                  <ProtectedRoute requiredRole={["community_user"]}>
                    <Layout type="dashboard">
                      <SelfReport />
                    </Layout>
                  </ProtectedRoute>
                }
              />

              {/* DISEASE MAPPING */}
              <Route path="/disease-mapping" element={
                <ProtectedRoute requiredRole={["healthcare_worker", "asha_worker", "district_health_official", "government_body"]}>
                  <Layout type="dashboard"><DiseaseMapping /></Layout>
                </ProtectedRoute>
              } />

              {/* ASHA COMMUNICATION */}
              <Route path="/asha-communication" element={
                <ProtectedRoute requiredRole={["asha_worker", "government_body", "district_health_official"]}>
                  <Layout type="dashboard"><ASHACommunication /></Layout>
                </ProtectedRoute>
              } />

              {/* AI WATER QUALITY PREDICTION */}
              <Route path="/ai-prediction" element={
                <ProtectedRoute requiredRole={["asha_worker", "volunteer", "district_health_official", "government_body"]}>
                  <Layout type="dashboard"><WaterQualityPrediction /></Layout>
                </ProtectedRoute>
              } />

              {/* DASHBOARD */}
              <Route path="/dashboard" element={
                <ProtectedRoute>
                  <Layout type="dashboard"><Dashboard /></Layout>
                </ProtectedRoute>
              } />

              {/* HEALTH DATA */}
              <Route path="/health" element={
                <ProtectedRoute requiredRole={["healthcare_worker", "admin"]}>
                  <Layout type="dashboard"><HealthData /></Layout>
                </ProtectedRoute>
              } />

              {/* WATER QUALITY */}
              <Route path="/water-quality" element={
                <ProtectedRoute>
                  <Layout type="dashboard"><WaterQuality /></Layout>
                </ProtectedRoute>
              } />

              {/* ALERTS */}
              <Route path="/alerts" element={
                <ProtectedRoute>
                  <Layout type="dashboard"><Alerts /></Layout>
                </ProtectedRoute>
              } />

              {/* EDUCATION */}
              <Route path="/education" element={
                <ProtectedRoute>
                  <Layout type="dashboard"><Education /></Layout>
                </ProtectedRoute>
              } />

              {/* GOV MANAGEMENT */}
              <Route path="/government/manage-accounts" element={
                <ProtectedRoute requiredRole={["admin", "government_body"]}>
                  <Layout type="dashboard"><GovernmentManagement /></Layout>
                </ProtectedRoute>
              } />

              {/* ADMIN REPORTS */}
              <Route path="/reports" element={
                <ProtectedRoute requiredRole="admin">
                  <Layout type="dashboard"><div>Reports Page (Coming Soon)</div></Layout>
                </ProtectedRoute>
              } />

            </Routes>
          </Router>
        </LanguageProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;
