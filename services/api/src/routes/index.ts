import { Router } from "express";
import { forgotPassword, login, logout, refresh, register, resetPassword, socialLogin, verifyEmail } from "../controllers/authController.js";
import { claimPairing, createPairing, createSession, getSession, startSession } from "../controllers/sessionController.js";
import { finalReport } from "../controllers/reportController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const router = Router();

router.get("/health", (_req, res) => res.json({ ok: true, service: "dualvision-api" }));
router.post("/auth/login", login);
router.post("/auth/register", register);
router.post("/auth/social/:provider", socialLogin);
router.post("/auth/refresh", refresh);
router.post("/auth/logout", logout);
router.post("/auth/forgot-password", forgotPassword);
router.post("/auth/reset-password", resetPassword);
router.post("/auth/verify-email", verifyEmail);
router.post("/sessions", requireAuth, createSession);
router.get("/sessions/:sessionId", requireAuth, getSession);
router.post("/sessions/:sessionId/pairings", requireAuth, createPairing);
router.post("/sessions/:sessionId/pairings/claim", claimPairing);
router.post("/sessions/:sessionId/start", requireAuth, startSession);
router.get("/sessions/:sessionId/report", requireAuth, requireRole("admin", "proctor"), finalReport);
