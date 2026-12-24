import bcrypt from "bcryptjs";
import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import { User } from "../models/User.js";

export const ADMIN_DEFAULT_QUOTA = Object.freeze({
  maxBoards: 100,
  maxAiReviewsPerHour: 100,
  maxAiGeneratesPerHour: 50,
  maxSnapshotsPerBoard: 25
});

export async function ensureAdminAccount() {
  const env = getEnv();
  const adminEmail = env.ADMIN_EMAIL.toLowerCase();

  const existing = await User.findOne({ email: adminEmail });
  if (existing) {
    if (existing.role !== "admin" || !existing.isEmailVerified) {
      existing.role = "admin";
      existing.isEmailVerified = true;
      existing.isSuspended = false;
      existing.quota = { ...ADMIN_DEFAULT_QUOTA, ...(existing.quota?.toObject?.() || {}) };
      await existing.save();
    }
    logger.info({ adminEmail }, "Admin account verified");
    return existing;
  }

  // If ADMIN_SEED_PASSWORD is provided via env (e.g. Railway/Render), seed admin at startup
  if (env.ADMIN_SEED_PASSWORD && env.ADMIN_SEED_PASSWORD.length >= 8) {
    const passwordHash = await bcrypt.hash(env.ADMIN_SEED_PASSWORD, 12);
    const created = await User.create({
      name: "Surya Admin",
      email: adminEmail,
      passwordHash,
      role: "admin",
      isEmailVerified: true,
      isSuspended: false,
      quota: ADMIN_DEFAULT_QUOTA,
      avatarColor: "#E04F3A",
      isDemo: false
    });
    logger.info({ adminEmail }, "Seeded initial admin account from ADMIN_SEED_PASSWORD");
    return created;
  }

  logger.info(
    { adminEmail },
    "Admin email configured: registering or signing in via Email OTP with this email grants full Admin role"
  );
  return null;
}
