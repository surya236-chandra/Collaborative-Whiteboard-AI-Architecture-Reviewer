import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGO_URI: z.string().min(1, "MONGO_URI is required"),
  REDIS_URL: z.string().optional().default(""),
  ADMIN_EMAIL: z
    .string()
    .trim()
    .toLowerCase()
    .email()
    .default("suryachandra2362000@gmail.com"),
  ADMIN_SEED_PASSWORD: z.string().optional().default(""),
  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === "true")
    .default(false),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  SMTP_FROM: z.string().optional().default("ArchBoard AI <no-reply@archboard.local>"),
  EMAIL_RELAY_URL: z.string().optional().default(""),
  EMAIL_RELAY_SECRET: z.string().optional().default(""),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
  JWT_ACCESS_EXPIRES: z.string().default("15m"),
  JWT_REFRESH_EXPIRES: z.string().default("7d"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_PRIMARY_MODEL: z.string().default("gemini-3.5-flash-lite"),
  GEMINI_FALLBACK_MODEL: z.string().default("gemini-3-flash-preview"),
  CLIENT_URL: z.string().default("http://localhost:5173"),
  COOKIE_SECURE: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === "true")
    .default(false)
});

let cachedEnv = null;

export function getEnv() {
  if (cachedEnv) return cachedEnv;

  const raw = {
    NODE_ENV: process.env.NODE_ENV || "development",
    PORT: process.env.PORT || 5000,
    MONGO_URI: process.env.MONGO_URI || "",
    REDIS_URL: process.env.REDIS_URL || "",
    ADMIN_EMAIL: process.env.ADMIN_EMAIL || "suryachandra2362000@gmail.com",
    ADMIN_SEED_PASSWORD: process.env.ADMIN_SEED_PASSWORD || "",
    SMTP_HOST: process.env.SMTP_HOST || "",
    SMTP_PORT: process.env.SMTP_PORT || 587,
    SMTP_SECURE: process.env.SMTP_SECURE ?? false,
    SMTP_USER: process.env.SMTP_USER || "",
    SMTP_PASS: process.env.SMTP_PASS || "",
    SMTP_FROM: process.env.SMTP_FROM || "ArchBoard AI <no-reply@archboard.local>",
    EMAIL_RELAY_URL: process.env.EMAIL_RELAY_URL || "",
    EMAIL_RELAY_SECRET: process.env.EMAIL_RELAY_SECRET || "",
    JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || "",
    JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || "",
    JWT_ACCESS_EXPIRES: process.env.JWT_ACCESS_EXPIRES || "15m",
    JWT_REFRESH_EXPIRES: process.env.JWT_REFRESH_EXPIRES || "7d",
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
    GEMINI_PRIMARY_MODEL: process.env.GEMINI_PRIMARY_MODEL || "gemini-3.5-flash-lite",
    GEMINI_FALLBACK_MODEL: process.env.GEMINI_FALLBACK_MODEL || "gemini-3-flash-preview",
    CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",
    COOKIE_SECURE: process.env.COOKIE_SECURE ?? (process.env.NODE_ENV === "production")
  };

  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid server environment configuration: ${issues}`);
  }

  cachedEnv = {
    ...parsed.data,
    ALLOWED_ORIGINS: parsed.data.CLIENT_URL.split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  };
  return cachedEnv;
}

export function resetEnvCacheForTest() {
  cachedEnv = null;
}
