import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './components/ThemeProvider';
import { LanguageProvider } from './contexts/LanguageContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import PublicLayout from './components/PublicLayout';
import LoadingSpinner from './components/LoadingSpinner';
import './App.css';
import './locales';

const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const HealthData = lazy(() => import('./pages/HealthData'));
const WaterQuality = lazy(() => import('./pages/WaterQuality'));
const Education = lazy(() => import('./pages/Education'));
const Alerts = lazy(() => import('./pages/Alerts'));
const CommunityChat = lazy(() => import('./pages/CommunityChat'));
const Map = lazy(() => import('./pages/Map'));
const News = lazy(() => import('./pages/News'));
const DiseaseMapping = lazy(() => import('./pages/DiseaseMapping'));
const ASHACommunication = lazy(() => import('./pages/ASHACommunication'));
const WaterQualityPrediction = lazy(() => import('./pages/ReportWaterQuality'));
const SymptomReporting = lazy(() => import('./pages/SymptomReporting'));
const GovernmentManagement = lazy(() => import('./pages/GovernmentManagement'));
const SelfReport = lazy(() => import('./pages/SelfReport'));
const LiveMLLab = lazy(() => import('./pages/LiveMLLab'));
const Reports = lazy(() => import('./pages/Reports'));

function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <LanguageProvider>
          <Router>
            <Suspense fallback={<LoadingSpinner message="Opening AquaShield…" />}>
            <Routes>

              {/* PUBLIC ROUTES */}
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />

              <Route path="/about" element={<PublicLayout><About /></PublicLayout>} />
              <Route path="/contact" element={<PublicLayout><Contact /></PublicLayout>} />
              <Route path="/map" element={<PublicLayout><Map /></PublicLayout>} />
              <Route path="/news" element={<PublicLayout><News /></PublicLayout>} />

              {/* COMMUNITY CHAT */}
              <Route path="/community" element={
                <ProtectedRoute>
                  <Layout type="dashboard"><CommunityChat /></Layout>
                </ProtectedRoute>
              } />

              {/* EXISTING ASHA REPORTING */}
              <Route path="/report-symptoms" element={
                <ProtectedRoute requiredRole={["admin", "asha_worker", "volunteer"]}>
                  <Layout type="dashboard"><SymptomReporting /></Layout>
                </ProtectedRoute>
              } />

              {/* ⭐ NEW — COMMUNITY SELF REPORTING FEATURE */}
              <Route 
                path="/self-report"
                element={
                  <ProtectedRoute requiredRole={["admin", "community_user", "district_health_official", "government_body"]}>
                    <Layout type="dashboard">
                      <SelfReport />
                    </Layout>
                  </ProtectedRoute>
                }
              />

              {/* DISEASE MAPPING */}
              <Route path="/disease-mapping" element={
                <ProtectedRoute requiredRole={["admin", "healthcare_worker", "asha_worker", "district_health_official", "government_body"]}>
                  <Layout type="dashboard"><DiseaseMapping /></Layout>
                </ProtectedRoute>
              } />

              {/* ASHA COMMUNICATION */}
              <Route path="/asha-communication" element={
                <ProtectedRoute requiredRole={["admin", "asha_worker", "government_body", "district_health_official"]}>
                  <Layout type="dashboard"><ASHACommunication /></Layout>
                </ProtectedRoute>
              } />

              {/* AI WATER QUALITY PREDICTION */}
              <Route path="/ai-prediction" element={
                <ProtectedRoute requiredRole={["admin", "asha_worker", "volunteer", "district_health_official", "government_body"]}>
                  <Layout type="dashboard"><WaterQualityPrediction /></Layout>
                </ProtectedRoute>
              } />

              {/* DASHBOARD */}
              <Route path="/dashboard" element={
                <ProtectedRoute>
                  <Layout type="dashboard"><Dashboard /></Layout>
                </ProtectedRoute>
              } />

              {/* LIVE ML TESTING */}
              <Route path="/ml-demo" element={
                <ProtectedRoute requiredRole={["admin", "asha_worker", "healthcare_worker", "district_health_official", "government_body"]}>
                  <Layout type="dashboard"><LiveMLLab /></Layout>
                </ProtectedRoute>
              } />

              {/* HEALTH DATA */}
              <Route path="/health" element={
                <ProtectedRoute requiredRole={["healthcare_worker", "admin", "district_health_official", "government_body"]}>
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
                <ProtectedRoute requiredRole={["admin", "district_health_official", "government_body"]}>
                  <Layout type="dashboard"><Reports /></Layout>
                </ProtectedRoute>
              } />

            </Routes>
            </Suspense>
          </Router>
        </LanguageProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;
