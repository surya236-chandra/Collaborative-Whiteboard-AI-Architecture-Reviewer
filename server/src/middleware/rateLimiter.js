import rateLimit from "express-rate-limit";
import { redisService } from "../services/redisService.js";

/**
 * Custom express-rate-limit Store backed by Railway/Upstash Redis in production
 * (enabling horizontal multi-replica rate limiting), while keeping isolated
 * in-memory windows during local dev and Vitest suites.
 */
function createDistributedStore(prefix, windowMs) {
  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const localHits = new Map();

  return {
    prefix: `rl:${prefix}:`,
    localKeys: false,
    async increment(key) {
      if (redisService.mode === "redis" && redisService.client?.status === "ready") {
        const redisKey = `rl:${prefix}:${key}`;
        const { count, ttlSeconds } = await redisService.incrWithTTL(redisKey, windowSec);
        return {
          totalHits: count,
          resetTime: new Date(Date.now() + ttlSeconds * 1000)
        };
      }

      const now = Date.now();
      const entry = localHits.get(key);
      if (!entry || now >= entry.resetAt) {
        const next = { totalHits: 1, resetAt: now + windowMs };
        localHits.set(key, next);
        return { totalHits: 1, resetTime: new Date(next.resetAt) };
      }
      entry.totalHits += 1;
      return { totalHits: entry.totalHits, resetTime: new Date(entry.resetAt) };
    },

    async decrement(key) {
      const entry = localHits.get(key);
      if (entry && entry.totalHits > 0) {
        entry.totalHits -= 1;
      }
    },

    async resetKey(key) {
      localHits.delete(key);
      if (redisService.mode === "redis" && redisService.client?.status === "ready") {
        await redisService.del(`rl:${prefix}:${key}`);
      }
    }
  };
}

function buildLimiter({ prefix, windowMs, max, code, message, keyGenerator }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { singleCount: false },
    store: createDistributedStore(prefix, windowMs),
    keyGenerator,
    handler: (req, res) => {
      res.status(429).json({
        error: {
          code: code || "TOO_MANY_REQUESTS",
          message: message || "Too many requests, please try again later",
          details: [],
          requestId: req.requestId || "unknown"
        }
      });
    }
  });
}

export function createRateLimiters() {
  return {
    globalLimiter: buildLimiter({
      prefix: "global",
      windowMs: 15 * 60 * 1000,
      max: 300,
      message: "Global API rate limit exceeded"
    }),
    authLimiter: buildLimiter({
      prefix: "auth",
      windowMs: 15 * 60 * 1000,
      max: 15,
      message: "Too many authentication attempts. Try again in 15 minutes."
    }),
    demoLimiter: buildLimiter({
      prefix: "demo",
      windowMs: 15 * 60 * 1000,
      max: 20,
      message: "Too many demo sessions created from this IP. Try again shortly."
    }),
    aiGenerateLimiter: buildLimiter({
      prefix: "aigen",
      windowMs: 60 * 60 * 1000,
      max: 5,
      keyGenerator: (req) => `${req.user?.id || "anon"}:${req.ip}`,
      message: "Free-tier AI diagram generation limit reached (5/hour)."
    })
  };
}
