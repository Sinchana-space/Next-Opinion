import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/landingpage";
import Login from "./pages/Login";
import Register from "./pages/Register";
import UserDashboard from "./pages/UserDashboard";
import DoctorDashboard from "./pages/DoctorDashboard";
import ThankYouPage from "./pages/ThankYouPage";
import FinalReportPage from "./pages/FinalReportPage";
import VideoCallWrapper from "./pages/VideoCallWrapper";
import DoctorDetails from "./components/DoctorDetails";
import ProtectedRoute from "./components/ProtectedRoute";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/user" element={<ProtectedRoute role="user"><UserDashboard /></ProtectedRoute>} />
        <Route path="/doctor" element={<ProtectedRoute role="doctor"><DoctorDashboard /></ProtectedRoute>} />
        <Route path="/doctor/:id" element={<ProtectedRoute role="user"><DoctorDetails /></ProtectedRoute>} />
        <Route path="/thank-you" element={<ProtectedRoute><ThankYouPage /></ProtectedRoute>} />
        <Route path="/call/:channel" element={<ProtectedRoute><VideoCallWrapper /></ProtectedRoute>} />
        <Route
          path="/final-report/:appointmentId"
          element={<ProtectedRoute role="doctor"><FinalReportPage /></ProtectedRoute>}
        />
        <Route path="/my-reports" element={<Navigate to="/user?view=reports" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
