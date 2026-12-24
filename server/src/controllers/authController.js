import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { nanoid } from "nanoid";
import { AVATAR_COLORS } from "@archboard/shared";
import { getEnv } from "../config/env.js";
import { User } from "../models/User.js";
import { Board } from "../models/Board.js";
import { AppError } from "../middleware/errorHandler.js";
import { provisionIsolatedDemoUser } from "../services/demoSeedService.js";
import { redisService } from "../services/redisService.js";
import { sendOtpEmail } from "../services/emailService.js";
import { ADMIN_DEFAULT_QUOTA } from "../services/adminSeedService.js";
import { recordAuditEvent } from "../services/auditService.js";

const REFRESH_COOKIE_NAME = "archboard_refresh";
const BCRYPT_ROUNDS = 12;
const OTP_TTL_SECONDS = 600; // 10 minutes in Redis

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function getClearCookieOptions() {
  const env = getEnv();
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SECURE ? "none" : "lax",
    path: "/api/auth"
  };
}

function getRefreshCookieOptions() {
  return {
    ...getClearCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000
  };
}

function signTokens(userId) {
  const env = getEnv();
  const accessToken = jwt.sign({ sub: userId, jti: nanoid(12) }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES
  });
  const refreshToken = jwt.sign({ sub: userId, jti: nanoid(16) }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES
  });
  return { accessToken, refreshToken };
}

async function issueSession(user, res) {
  const { accessToken, refreshToken } = signTokens(user._id.toString());
  user.refreshTokenHash = sha256(refreshToken);
  user.usage = {
    totalAiReviews: user.usage?.totalAiReviews ?? 0,
    totalAiGenerates: user.usage?.totalAiGenerates ?? 0,
    lastActiveAt: new Date()
  };
  await user.save();
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  return { accessToken, user: user.toSafeJSON() };
}

async function createAndSendOtp(email, purpose) {
  const code = generateSixDigitOtp();
  const key = `otp:${purpose}:${email}`;
  await redisService.setJSON(key, { codeHash: sha256(code), attempts: 0 }, OTP_TTL_SECONDS);
  const delivery = await sendOtpEmail({ to: email, code, purpose });
  return delivery;
}

async function verifyStoredOtp(email, purpose, code) {
  const key = `otp:${purpose}:${email}`;
  const stored = await redisService.getJSON(key);
  if (!stored) {
    throw new AppError(400, "OTP_EXPIRED", "Verification code expired or not requested");
  }
  if ((stored.attempts || 0) >= 5) {
    await redisService.del(key);
    throw new AppError(429, "OTP_LOCKED", "Too many invalid OTP attempts. Request a new code.");
  }
  if (sha256(code) !== stored.codeHash) {
    await redisService.setJSON(
      key,
      { ...stored, attempts: (stored.attempts || 0) + 1 },
      OTP_TTL_SECONDS
    );
    throw new AppError(400, "INVALID_OTP", "Invalid 6-digit verification code");
  }
  await redisService.del(key);
}

export async function register(req, res, next) {
  try {
    const env = getEnv();
    const { name, email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      return next(new AppError(409, "EMAIL_EXISTS", "An account with this email already exists"));
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const isAdminEmail = normalizedEmail === env.ADMIN_EMAIL.toLowerCase();

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: isAdminEmail ? "admin" : "user",
      isEmailVerified: false,
      isSuspended: false,
      ...(isAdminEmail ? { quota: ADMIN_DEFAULT_QUOTA } : {}),
      avatarColor,
      isDemo: false
    });

    const delivery = await createAndSendOtp(normalizedEmail, "verify");
    const session = await issueSession(user, res);
    return res.status(201).json({
      ...session,
      emailVerification: {
        required: true,
        deliveryMode: delivery.mode,
        ...(delivery.devCode ? { devCode: delivery.devCode } : {})
      }
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const env = getEnv();
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select(
      "+passwordHash +refreshTokenHash"
    );

    if (!user) {
      await bcrypt.compare(password, "$2a$12$invalidhashplaceholder0000000000000000000000000000000");
      return next(new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password"));
    }

    const matched = await bcrypt.compare(password, user.passwordHash);
    if (!matched) {
      return next(new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password"));
    }

    if (user.isSuspended) {
      return next(
        new AppError(403, "ACCOUNT_SUSPENDED", "This account has been suspended by an administrator")
      );
    }

    // Ensure configured admin email always retains admin role
    if (normalizedEmail === env.ADMIN_EMAIL.toLowerCase() && user.role !== "admin") {
      user.role = "admin";
      user.quota = { ...ADMIN_DEFAULT_QUOTA, ...(user.quota?.toObject?.() || {}) };
    }

    const session = await issueSession(user, res);
    return res.status(200).json(session);
  } catch (err) {
    return next(err);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const { email, code } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    await verifyStoredOtp(normalizedEmail, "verify", code);

    const user = await User.findOneAndUpdate(
      { email: normalizedEmail },
      { $set: { isEmailVerified: true } },
      { new: true }
    );
    if (!user) {
      return next(new AppError(404, "USER_NOT_FOUND", "Account not found"));
    }

    return res.status(200).json({
      message: "Email address verified successfully",
      user: user.toSafeJSON()
    });
  } catch (err) {
    return next(err);
  }
}

export async function resendVerification(req, res, next) {
  try {
    const email = req.user.email.toLowerCase();
    const delivery = await createAndSendOtp(email, "verify");
    return res.status(200).json({
      message: "Verification code sent to your email",
      deliveryMode: delivery.mode,
      ...(delivery.devCode ? { devCode: delivery.devCode } : {})
    });
  } catch (err) {
    return next(err);
  }
}

export async function requestEmailOtp(req, res, next) {
  try {
    const env = getEnv();
    const normalizedEmail = req.body.email.trim().toLowerCase();

    let user = await User.findOne({ email: normalizedEmail });

    // Auto-provision the configured admin email if logging in passwordlessly for the first time
    if (!user && normalizedEmail === env.ADMIN_EMAIL.toLowerCase()) {
      const passwordHash = await bcrypt.hash(`otp_init_${nanoid(24)}`, BCRYPT_ROUNDS);
      user = await User.create({
        name: "Surya Admin",
        email: normalizedEmail,
        passwordHash,
        role: "admin",
        isEmailVerified: true,
        quota: ADMIN_DEFAULT_QUOTA,
        avatarColor: "#E04F3A",
        isDemo: false
      });
    }

    if (!user) {
      // Avoid enumerating accounts
      return res.status(200).json({
        message: "If an account exists for this email, a 6-digit sign-in code has been sent."
      });
    }

    if (user.isSuspended) {
      return next(new AppError(403, "ACCOUNT_SUSPENDED", "This account is suspended"));
    }

    const delivery = await createAndSendOtp(normalizedEmail, "login");
    return res.status(200).json({
      message: "6-digit sign-in code sent to your email",
      deliveryMode: delivery.mode,
      ...(delivery.devCode ? { devCode: delivery.devCode } : {})
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyEmailOtp(req, res, next) {
  try {
    const env = getEnv();
    const { email, code } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    await verifyStoredOtp(normalizedEmail, "login", code);

    const user = await User.findOne({ email: normalizedEmail }).select("+refreshTokenHash");
    if (!user) {
      return next(new AppError(404, "USER_NOT_FOUND", "Account not found"));
    }
    if (user.isSuspended) {
      return next(new AppError(403, "ACCOUNT_SUSPENDED", "This account is suspended"));
    }

    user.isEmailVerified = true;
    if (normalizedEmail === env.ADMIN_EMAIL.toLowerCase()) {
      user.role = "admin";
    }

    const session = await issueSession(user, res);
    return res.status(200).json(session);
  } catch (err) {
    return next(err);
  }
}

export async function demoLogin(_req, res, next) {
  try {
    const { user, boards } = await provisionIsolatedDemoUser();
    const session = await issueSession(user, res);
    return res.status(201).json({
      ...session,
      seededBoards: boards.map((b) => ({
        id: b._id.toString(),
        roomId: b.roomId,
        title: b.title,
        templateId: b.templateId
      }))
    });
  } catch (err) {
    return next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!token) {
      return next(new AppError(401, "REFRESH_REQUIRED", "Refresh token missing"));
    }

    const env = getEnv();
    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
    } catch {
      res.clearCookie(REFRESH_COOKIE_NAME, getClearCookieOptions());
      return next(new AppError(401, "INVALID_REFRESH", "Refresh token invalid or expired"));
    }

    const user = await User.findById(decoded.sub).select("+refreshTokenHash");
    if (!user || !user.refreshTokenHash || user.isSuspended) {
      res.clearCookie(REFRESH_COOKIE_NAME, getClearCookieOptions());
      return next(new AppError(401, "SESSION_REVOKED", "Session has been revoked"));
    }

    const incomingHash = sha256(token);
    if (incomingHash !== user.refreshTokenHash) {
      user.refreshTokenHash = null;
      await user.save();
      res.clearCookie(REFRESH_COOKIE_NAME, getClearCookieOptions());
      recordAuditEvent({
        action: "SECURITY_REFRESH_REPLAY",
        actorId: user._id,
        actorEmail: user.email,
        targetType: "session",
        targetId: user._id.toString(),
        summary: `Revoked session after refresh token replay reuse detected for ${user.email}`,
        ip: req.ip
      });
      return next(
        new AppError(401, "TOKEN_REUSE_DETECTED", "Refresh token reuse detected; please log in again")
      );
    }

    const session = await issueSession(user, res);
    return res.status(200).json(session);
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    await User.findByIdAndUpdate(req.user.id, { $set: { refreshTokenHash: null } });
    if (req.user.jti) {
      // Short-lived Redis blacklist for access token lifetime (15m)
      await redisService.set(`revoked:jti:${req.user.jti}`, "1", 15 * 60);
    }
    res.clearCookie(REFRESH_COOKIE_NAME, getClearCookieOptions());
    return res.status(200).json({ message: "Logged out successfully" });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const [boardsOwned, aiReviewsUsedThisHour, aiGeneratesUsedThisHour] = await Promise.all([
      Board.countDocuments({ owner: req.user.id }),
      redisService.getNumber(`quota:review:${req.user.id}`),
      redisService.getNumber(`quota:generate:${req.user.id}`)
    ]);

    return res.status(200).json({
      user: req.user,
      liveUsage: {
        boardsOwned,
        aiReviewsUsedThisHour,
        aiGeneratesUsedThisHour,
        redis: redisService.getStatus()
      }
    });
  } catch (err) {
    return next(err);
  }
}
