import { Router } from "express";
import { isDbConnected } from "../config/db.js";
import { getEnv } from "../config/env.js";
import { redisService } from "../services/redisService.js";

export function createHealthRouter() {
  const router = Router();

  router.get("/", (req, res) => {
    const env = getEnv();
    const relayReady = Boolean(env.EMAIL_RELAY_URL && env.EMAIL_RELAY_SECRET);
    const smtpReady = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
    const io = req.app.get("io");
    const realtime = io?.getRealtimeStats?.() || {
      activeRooms: 0,
      activeSockets: 0,
      redisPubSubActive: false
    };

    res.status(200).json({
      status: "ok",
      dbConnected: isDbConnected(),
      redis: redisService.getStatus(),
      realtime,
      emailConfigured: relayReady || smtpReady,
      emailTransport: relayReady ? "https-relay" : smtpReady ? "smtp" : "dev-console",
      uptimeSeconds: Math.floor(process.uptime()),
      aiConfigured: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.length > 10),
      docsUrl: "/api/docs",
      timestamp: new Date().toISOString()
    });
  });

  // Kubernetes / SRE Liveness Probe
  router.get("/live", (_req, res) => {
    res.status(200).json({ status: "alive", uptimeSeconds: Math.floor(process.uptime()) });
  });

  // Kubernetes / SRE Readiness Probe
  router.get("/ready", (_req, res) => {
    const dbReady = isDbConnected();
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? "ready" : "not_ready",
      dbConnected: dbReady,
      redis: redisService.getStatus()
    });
  });

  return router;
}
