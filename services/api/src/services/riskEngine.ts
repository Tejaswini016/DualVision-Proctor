import { MonitoringEvent, RISK_WEIGHTS, RiskState, riskBand, ViolationType } from "@dualvision/shared";
import { query } from "../config/db.js";

export class RiskEngine {
  async apply(event: MonitoringEvent): Promise<RiskState> {
    const delta = RISK_WEIGHTS[event.type] ?? 0;
    await query(
      `insert into risk_scores (session_id, score, reason, delta)
       values ($1, least(100, coalesce((select score from risk_scores where session_id=$1 order by created_at desc limit 1), 0) + $2), $3, $2)`,
      [event.sessionId, delta, event.type]
    );

    const { rows } = await query<{ score: number }>(
      "select score from risk_scores where session_id=$1 order by created_at desc limit 1",
      [event.sessionId]
    );
    const reasons = await query<{ reason: ViolationType; delta: number; count: string }>(
      "select reason, max(delta)::int as delta, count(*) from risk_scores where session_id=$1 group by reason order by count(*) desc",
      [event.sessionId]
    );
    const score = Math.min(100, Number(rows[0]?.score ?? 0));
    return {
      sessionId: event.sessionId,
      score,
      band: riskBand(score),
      reasons: reasons.rows.map((r) => ({ type: r.reason, delta: r.delta, count: Number(r.count) })),
      updatedAt: new Date().toISOString()
    };
  }
}
