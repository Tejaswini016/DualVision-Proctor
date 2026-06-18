import type { Server as HttpServer } from "http";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { MonitoringEvent } from "@dualvision/shared";
import { env } from "../config/env.js";
import { query } from "../config/db.js";
import { persistMonitoringEvent } from "../services/alertService.js";

export function attachSocket(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: { origin: true, credentials: true },
    transports: ["websocket"]
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("missing token"));
    try {
      socket.data.user = jwt.verify(token, env.JWT_SECRET, { issuer: env.JWT_ISSUER });
      next();
    } catch {
      next(new Error("invalid token"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("session:join", async ({ sessionId, device }) => {
      socket.data.sessionId = sessionId;
      socket.data.device = device;
      socket.join(`session:${sessionId}`);
      if (device === "laptop" || device === "mobile") {
        await query(`update sessions set ${device}_status='connected' where id=$1`, [sessionId]);
      }
      io.to(`session:${sessionId}`).emit("connection:update", { sessionId, device, status: "connected" });
    });

    socket.on("webrtc:offer", (payload) => socket.to(`session:${payload.sessionId}`).emit("webrtc:offer", payload));
    socket.on("webrtc:answer", (payload) => socket.to(`session:${payload.sessionId}`).emit("webrtc:answer", payload));
    socket.on("webrtc:ice", (payload) => socket.to(`session:${payload.sessionId}`).emit("webrtc:ice", payload));

    socket.on("monitoring:event", async (event: MonitoringEvent) => {
      const risk = await persistMonitoringEvent(event);
      io.to(`session:${event.sessionId}`).emit("alert:new", event);
      io.to(`session:${event.sessionId}`).emit("risk:update", risk);
    });

    socket.on("disconnecting", async () => {
      const sessionId = socket.data.sessionId;
      const device = socket.data.device;
      if (sessionId && (device === "laptop" || device === "mobile")) {
        await query(`update sessions set ${device}_status='disconnected' where id=$1`, [sessionId]).catch(() => undefined);
      }
      for (const room of socket.rooms) {
        if (room.startsWith("session:")) socket.to(room).emit("connection:update", { sessionId, device, status: "disconnected" });
      }
    });
  });

  return io;
}
