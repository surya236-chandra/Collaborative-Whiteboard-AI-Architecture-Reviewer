import { Router } from "express";
import { isDbConnected } from "../config/db.js";
import { getEnv } from "../config/env.js";
import { redisService } from "../services/redisService.js";

export function createHealthRouter() {
  const router = Router();

  router.get("/", (_req, res) => {
    const env = getEnv();
    const relayReady = Boolean(env.EMAIL_RELAY_URL && env.EMAIL_RELAY_SECRET);
    const smtpReady = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
    res.status(200).json({
      status: "ok",
      dbConnected: isDbConnected(),
      redis: redisService.getStatus(),
      emailConfigured: relayReady || smtpReady,
      emailTransport: relayReady ? "https-relay" : smtpReady ? "smtp" : "dev-console",
      uptimeSeconds: Math.floor(process.uptime()),
      aiConfigured: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.length > 10),
      timestamp: new Date().toISOString()
    });
  });

  return router;
}
