import type { Request, Response } from "express";
import { query } from "../config/db.js";

export async function finalReport(req: Request, res: Response) {
  const sessionId = req.params.sessionId;
  const session = await query<{ face_verified: boolean; [key: string]: unknown }>("select s.*, u.email from sessions s join users u on u.id=s.candidate_id where s.id=$1", [sessionId]);
  const alerts = await query("select * from alerts where session_id=$1 order by occurred_at", [sessionId]);
  const recordings = await query("select * from recordings where session_id=$1 order by started_at", [sessionId]);
  const risk = await query<{ score: number }>("select score from risk_scores where session_id=$1 order by created_at desc limit 1", [sessionId]);
  res.json({
    session: session.rows[0],
    identityVerification: session.rows[0]?.face_verified ? "verified" : "not_verified",
    totalAlerts: alerts.rowCount,
    riskScore: risk.rows[0]?.score ?? 0,
    violationTimeline: alerts.rows,
    videoEvidenceLinks: recordings.rows.map((r: any) => r.storage_url),
    screenshots: alerts.rows.filter((a: any) => a.metadata?.screenshotUrl).map((a: any) => a.metadata.screenshotUrl)
  });
}
