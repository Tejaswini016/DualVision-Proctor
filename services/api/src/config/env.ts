import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.string().default("development"),
  API_PORT: z.coerce.number().default(8080),
  WEB_URL: z.string().url().default("http://localhost:5173"),
  AI_SERVICE_URL: z.string().url().default("http://localhost:8090"),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string(),
  JWT_SECRET: z.string().min(24),
  JWT_ISSUER: z.string().default("dualvision-proctor"),
  STORAGE_ROOT: z.string().default("/data/recordings"),
  DEMO_ALLOW_ANY_LOGIN: z.coerce.boolean().default(true)
});

export const env = schema.parse(process.env);
