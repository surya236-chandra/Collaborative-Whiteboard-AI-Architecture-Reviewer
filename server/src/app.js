import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { LIMITS } from "@archboard/shared";
import { getEnv } from "./config/env.js";
import { logger } from "./config/logger.js";
import { requestIdMiddleware } from "./middleware/requestIdMiddleware.js";
import { mongoSanitizeMiddleware } from "./middleware/validateMiddleware.js";
import { createRateLimiters } from "./middleware/rateLimiter.js";
import { requireAdmin, requireAuth } from "./middleware/authMiddleware.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { metricsMiddleware, metricsService } from "./services/metricsService.js";
import { createHealthRouter } from "./routes/healthRoutes.js";
import { createDocsRouter } from "./routes/docsRoutes.js";
import { createAuthRouter } from "./routes/authRoutes.js";
import { createBoardRouter } from "./routes/boardRoutes.js";
import { createAIRouter } from "./routes/aiRoutes.js";
import { createAdminRouter } from "./routes/adminRoutes.js";

export function createApp({ aiClientOverride = null } = {}) {
  const env = getEnv();
  const app = express();
  const limiters = createRateLimiters();

  // Cloud reverse proxy support (Railway / Render — PIT-03)
  app.set("trust proxy", 1);

  app.use(requestIdMiddleware);
  app.use(metricsMiddleware);
  app.use(compression());

  if (env.NODE_ENV !== "test") {
    app.use(pinoHttp({ logger }));
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" }
    })
  );

  // Strict CORS origin allowlist (SEC-08)
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (env.ALLOWED_ORIGINS.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      exposedHeaders: ["X-Cache", "X-Request-Id", "Retry-After"]
    })
  );

  app.use(express.json({ limit: LIMITS.MAX_HTTP_BODY_SIZE }));
  app.use(cookieParser());
  app.use(mongoSanitizeMiddleware);

  // Health probes & interactive OpenAPI 3.1 docs bypass global limiter
  app.use("/api/health", createHealthRouter());
  app.use("/api", createDocsRouter());

  // Prometheus text-format SRE metrics (Admin-only)
  app.get("/api/metrics", requireAuth, requireAdmin, (req, res) => {
    const io = req.app.get("io");
    const realtime = io?.getRealtimeStats?.() || {
      activeRooms: 0,
      activeSockets: 0,
      redisPubSubActive: false
    };
    res.setHeader("Content-Type", "text/plain; version=0.0.4; charset=utf-8");
    res.status(200).send(metricsService.renderPrometheus(realtime));
  });

  app.use("/api", limiters.globalLimiter);
  app.use("/api/auth", createAuthRouter(limiters));
  app.use("/api/boards", createBoardRouter());
  app.use("/api/ai", createAIRouter(limiters, { aiClientOverride }));
  app.use("/api/admin", createAdminRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
