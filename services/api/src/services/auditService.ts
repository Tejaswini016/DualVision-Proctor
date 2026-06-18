import type { Request } from "express";
import { query } from "../config/db.js";

export async function auditAction(
  req: Request,
  action: string,
  resourceType: string,
  resourceId: string,
  metadata: Record<string, unknown> = {}
) {
  await query(
    `insert into audit_logs (actor_id, action, resource_type, resource_id, ip_address, user_agent, metadata)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [
      req.user?.id ?? null,
      action,
      resourceType,
      resourceId,
      req.ip,
      req.header("user-agent") ?? null,
      metadata
    ]
  ).catch(() => undefined);
}
