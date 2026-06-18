import type { Request, Response } from "express";
import { nanoid } from "nanoid";
import QRCode from "qrcode";
import { query } from "../config/db.js";
import { env } from "../config/env.js";
import { signToken } from "../middleware/auth.js";
import { auditAction } from "../services/auditService.js";

export async function createSession(req: Request, res: Response) {
  const { examId, candidateId } = req.body;
  const id = nanoid();
  await query(
    "insert into sessions (id, exam_id, candidate_id, status, laptop_status, mobile_status) values ($1,$2,$3,'setup','pending','pending')",
    [id, examId, candidateId]
  );
  await auditAction(req, "session.created", "session", id, { examId, candidateId });
  res.status(201).json({ id, status: "setup" });
}

export async function createPairing(req: Request, res: Response) {
  const { sessionId } = req.params;
  const token = nanoid(48);
  const expiresAt = new Date(Date.now() + 60 * 60_000);
  await query(
    "insert into device_pairings (session_id, pairing_token, status, expires_at) values ($1,$2,'pending',$3)",
    [sessionId, token, expiresAt]
  );
  const origin = req.header("origin");
  const webUrl = origin?.startsWith("https://") ? origin : env.WEB_URL;
  const payload = `${webUrl}/mobile-pair?sessionId=${sessionId}&token=${token}`;
  const qrDataUrl = await QRCode.toDataURL(payload);
  await auditAction(req, "device_pairing.created", "session", sessionId, { expiresAt });
  res.json({ sessionId, token, expiresAt, qrDataUrl, payload });
}

export async function claimPairing(req: Request, res: Response) {
  const { sessionId } = req.params;
  const { token, fingerprint = {} } = req.body;
  const pairing = await query<{ pairing_token: string; status: string }>(
    `select pairing_token from device_pairings
     where session_id=$1 and pairing_token=$2 and status in ('pending','paired') and expires_at > now()
     order by created_at desc limit 1`,
    [sessionId, token]
  );
  if (!pairing.rows[0]) return res.status(404).json({ error: "pairing_not_found_or_expired" });

  const session = await query<{ candidate_id: string; email: string }>(
    `select s.candidate_id, u.email
     from sessions s
     join users u on u.id=s.candidate_id
     where s.id=$1`,
    [sessionId]
  );
  const candidate = session.rows[0];
  if (!candidate) return res.status(404).json({ error: "session_not_found" });

  if (pairing.rows[0].status === "pending") {
    await query(
      `update device_pairings
       set status='paired', paired_at=now(), mobile_device_fingerprint=$3
       where session_id=$1 and pairing_token=$2`,
      [sessionId, token, fingerprint]
    );
  }
  await query("update sessions set mobile_status='connected', face_verified=true where id=$1", [sessionId]);
  await auditAction(req, "device_pairing.claimed", "session", sessionId, { fingerprint });

  const auth = { id: candidate.candidate_id, email: candidate.email, role: "candidate" as const };
  res.json({ token: signToken(auth), user: auth, sessionId, device: "mobile" });
}

export async function getSession(req: Request, res: Response) {
  const { rows } = await query("select * from sessions where id=$1", [req.params.sessionId]);
  if (!rows[0]) return res.status(404).json({ error: "session_not_found" });
  res.json(rows[0]);
}

export async function startSession(req: Request, res: Response) {
  const { rows } = await query(
    `update sessions set status='live', started_at=now()
     where id=$1 and laptop_status='connected' and mobile_status='connected' and face_verified=true
     returning *`,
    [req.params.sessionId]
  );
  if (!rows[0]) return res.status(409).json({ error: "setup_incomplete" });
  await auditAction(req, "session.started", "session", req.params.sessionId);
  res.json(rows[0]);
}
