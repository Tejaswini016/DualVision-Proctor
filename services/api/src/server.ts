import http from "http";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import pinoHttpModule from "pino-http";
import { env } from "./config/env.js";
import { router } from "./routes/index.js";
import { attachSocket } from "./socket/index.js";

const app = express();
app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "10mb" }));
app.use((pinoHttpModule as unknown as () => express.RequestHandler)());
app.use("/api", router);

const server = http.createServer(app);
attachSocket(server);

server.listen(env.API_PORT, () => {
  console.log(`DualVision API listening on ${env.API_PORT}`);
});
