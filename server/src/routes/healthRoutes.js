import { Router } from "express";
import { isDbConnected } from "../config/db.js";
import { getEnv } from "../config/env.js";
import { redisService } from "../services/redisService.js";

export function createHealthRouter() {
  const router = Router();

  router.get("/", (_req, res) => {
    const env = getEnv();
    res.status(200).json({
      status: "ok",
      dbConnected: isDbConnected(),
      redis: redisService.getStatus(),
      emailConfigured: Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
      uptimeSeconds: Math.floor(process.uptime()),
      aiConfigured: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.length > 10),
      timestamp: new Date().toISOString()
    });
  });

  return router;
}
