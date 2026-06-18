import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const dist = path.join(root, "apps", "web", "dist");
const app = express();
const pairedSessions = new Set();

app.get("/local-pair/claim", (req, res) => {
  const sessionId = String(req.query.sessionId ?? "");
  if (sessionId) pairedSessions.add(sessionId);
  res.json({ ok: Boolean(sessionId), sessionId });
});

app.get("/local-pair/status", (req, res) => {
  const sessionId = String(req.query.sessionId ?? "");
  res.json({ connected: Boolean(sessionId && pairedSessions.has(sessionId)) });
});

app.use(express.static(dist));
app.get("*", (_req, res) => {
  res.sendFile(path.join(dist, "index.html"));
});

const port = Number(process.env.PORT ?? 4173);
app.listen(port, "0.0.0.0", () => {
  console.log(`DualVision local preview running on http://localhost:${port}`);
});
