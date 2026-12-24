import pino from "pino";

export const logger = pino({
  level: process.env.NODE_ENV === "test" ? "silent" : process.env.LOG_LEVEL || "info",
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "*.password",
      "*.passwordHash",
      "*.refreshToken",
      "*.refreshTokenHash",
      "*.GEMINI_API_KEY",
      "*.JWT_ACCESS_SECRET",
      "*.JWT_REFRESH_SECRET"
    ],
    censor: "[REDACTED]"
  }
});
