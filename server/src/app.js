import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { LIMITS } from "@archboard/shared";
import { getEnv } from "./config/env.js";
import { logger } from "./config/logger.js";
import { requestIdMiddleware } from "./middleware/requestIdMiddleware.js";
import { mongoSanitizeMiddleware } from "./middleware/validateMiddleware.js";
import { createRateLimiters } from "./middleware/rateLimiter.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { createHealthRouter } from "./routes/healthRoutes.js";
import { createAuthRouter } from "./routes/authRoutes.js";
import { createBoardRouter } from "./routes/boardRoutes.js";
import { createAIRouter } from "./routes/aiRoutes.js";
import { createAdminRouter } from "./routes/adminRoutes.js";

export function createApp({ aiClientOverride = null } = {}) {
  const env = getEnv();
  const app = express();
  const limiters = createRateLimiters();

  // Render & cloud reverse proxy support (PIT-03)
  app.set("trust proxy", 1);

  app.use(requestIdMiddleware);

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

  // Health route bypasses global limiter so cold-start probes never fail
  app.use("/api/health", createHealthRouter());

  app.use("/api", limiters.globalLimiter);
  app.use("/api/auth", createAuthRouter(limiters));
  app.use("/api/boards", createBoardRouter());
  app.use("/api/ai", createAIRouter(limiters, { aiClientOverride }));
  app.use("/api/admin", createAdminRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
