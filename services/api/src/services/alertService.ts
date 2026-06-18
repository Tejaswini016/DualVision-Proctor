import { MonitoringEvent } from "@dualvision/shared";
import { query } from "../config/db.js";
import { RiskEngine } from "./riskEngine.js";

const riskEngine = new RiskEngine();

export async function persistMonitoringEvent(event: MonitoringEvent) {
  const candidate = await query<{ candidate_id: string }>(
    "select candidate_id from sessions where id=$1",
    [event.sessionId]
  );
  const candidateId = candidate.rows[0]?.candidate_id ?? event.candidateId;

  await query(
    `insert into alerts (session_id, candidate_id, device, type, severity, confidence, metadata, occurred_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      event.sessionId,
      candidateId,
      event.device,
      event.type,
      event.severity,
      event.confidence,
      event.metadata ?? {},
      event.occurredAt
    ]
  );
  await query(
    `insert into violations (session_id, candidate_id, type, severity, evidence, occurred_at)
     values ($1,$2,$3,$4,$5,$6)`,
    [event.sessionId, candidateId, event.type, event.severity, event.metadata ?? {}, event.occurredAt]
  );
  return riskEngine.apply(event);
}
