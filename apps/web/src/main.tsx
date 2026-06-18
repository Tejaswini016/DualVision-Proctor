import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./styles.css";
import { Login } from "./pages/Login";
import { OAuthChoice } from "./pages/OAuthChoice";
import { MobilePair } from "./pages/MobilePair";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { ResetPassword, VerifyEmail } from "./pages/AuthAction";
import { CandidateDashboard } from "./pages/CandidateDashboard";
import { FaceVerification } from "./pages/FaceVerification";
import { DeviceSetup } from "./pages/DeviceSetup";
import { LaptopCameraCheck } from "./pages/LaptopCameraCheck";
import { MicrophoneCheck } from "./pages/MicrophoneCheck";
import { StartExam } from "./pages/StartExam";
import { LiveExam } from "./pages/LiveExam";
import { AdminDashboard } from "./pages/AdminDashboard";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/login" element={<Login mode="login" />} />
        <Route path="/sign-in" element={<Login mode="register" />} />
        <Route path="/forgot-password" element={<Login mode="forgot" />} />
        <Route path="/oauth/:provider" element={<OAuthChoice />} />
        <Route path="/mobile-pair" element={<MobilePair />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/candidate" element={<ProtectedRoute roles={["candidate"]}><CandidateDashboard /></ProtectedRoute>} />
        <Route path="/face-verification" element={<ProtectedRoute roles={["candidate"]}><FaceVerification /></ProtectedRoute>} />
        <Route path="/setup/:sessionId" element={<DeviceSetup />} />
        <Route path="/setup/:sessionId/laptop-camera" element={<ProtectedRoute roles={["candidate"]}><LaptopCameraCheck /></ProtectedRoute>} />
        <Route path="/setup/:sessionId/microphone" element={<ProtectedRoute roles={["candidate"]}><MicrophoneCheck /></ProtectedRoute>} />
        <Route path="/setup/:sessionId/start" element={<ProtectedRoute roles={["candidate"]}><StartExam /></ProtectedRoute>} />
        <Route path="/exam/:sessionId" element={<ProtectedRoute roles={["candidate"]}><LiveExam /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute roles={["admin", "proctor"]}><AdminDashboard /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
