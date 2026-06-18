import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export interface AuthUser {
  id: string;
  role: "candidate" | "admin" | "proctor";
  email: string;
  username?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signAccessToken(user: AuthUser) {
  return jwt.sign(user, env.JWT_SECRET, { issuer: env.JWT_ISSUER, expiresIn: "15m", subject: user.id });
}

export function signToken(user: AuthUser) {
  return signAccessToken(user);
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const raw = req.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (!raw) return res.status(401).json({ error: "missing_token" });
  try {
    req.user = jwt.verify(raw, env.JWT_SECRET, { issuer: env.JWT_ISSUER }) as AuthUser;
    next();
  } catch {
    res.status(401).json({ error: "invalid_token" });
  }
}

export function requireRole(...roles: AuthUser["role"][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: "forbidden" });
    next();
  };
}
