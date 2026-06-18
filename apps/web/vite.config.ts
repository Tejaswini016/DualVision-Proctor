import react from "@vitejs/plugin-react";
import { defineConfig, Plugin } from "vite";

function localPairingPlugin(): Plugin {
  const pairedSessions = new Set<string>();

  return {
    name: "dualvision-local-pairing",
    configureServer(server) {
      server.middlewares.use("/local-pair/claim", (req, res) => {
        const url = new URL(req.url ?? "", "http://local.dualvision");
        const sessionId = url.searchParams.get("sessionId");
        if (sessionId) pairedSessions.add(sessionId);
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ ok: Boolean(sessionId), sessionId }));
      });

      server.middlewares.use("/local-pair/status", (req, res) => {
        const url = new URL(req.url ?? "", "http://local.dualvision");
        const sessionId = url.searchParams.get("sessionId");
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ connected: Boolean(sessionId && pairedSessions.has(sessionId)) }));
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), localPairingPlugin()],
  server: {
    host: "0.0.0.0",
    allowedHosts: true
  }
});
