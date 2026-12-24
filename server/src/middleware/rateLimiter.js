import rateLimit from "express-rate-limit";

function buildLimiter({ windowMs, max, code, message, keyGenerator }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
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
      windowMs: 15 * 60 * 1000,
      max: 300,
      message: "Global API rate limit exceeded"
    }),
    authLimiter: buildLimiter({
      windowMs: 15 * 60 * 1000,
      max: 15,
      message: "Too many authentication attempts. Try again in 15 minutes."
    }),
    demoLimiter: buildLimiter({
      windowMs: 15 * 60 * 1000,
      max: 20,
      message: "Too many demo sessions created from this IP. Try again shortly."
    }),
    aiGenerateLimiter: buildLimiter({
      windowMs: 60 * 60 * 1000,
      max: 5,
      keyGenerator: (req) => `${req.user?.id || "anon"}:${req.ip}`,
      message: "Free-tier AI diagram generation limit reached (5/hour)."
    })
  };
}
