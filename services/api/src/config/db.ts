import pg from "pg";
import type { QueryResultRow } from "pg";
import { env } from "./env.js";

export const db = new pg.Pool({
  connectionString: env.DATABASE_URL,
  max: 40,
  idleTimeoutMillis: 30_000
});

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  const result = await db.query<T>(text, params);
  return result;
}
