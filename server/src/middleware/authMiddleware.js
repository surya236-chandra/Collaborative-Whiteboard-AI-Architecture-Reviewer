import jwt from "jsonwebtoken";
import { LIMITS } from "@archboard/shared";
import { getEnv } from "../config/env.js";
import { User } from "../models/User.js";
import { redisService } from "../services/redisService.js";
import { AppError } from "./errorHandler.js";

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  return null;
}

function hydrateRequestUser(user, jti = null) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role || "user",
    isEmailVerified: Boolean(user.isEmailVerified),
    isSuspended: Boolean(user.isSuspended),
    quota: {
      maxBoards: user.quota?.maxBoards ?? LIMITS.MAX_BOARDS_PER_USER,
      maxAiReviewsPerHour: user.quota?.maxAiReviewsPerHour ?? 10,
      maxAiGeneratesPerHour: user.quota?.maxAiGeneratesPerHour ?? 5,
      maxSnapshotsPerBoard: user.quota?.maxSnapshotsPerBoard ?? LIMITS.MAX_SNAPSHOTS_PER_BOARD
    },
    usage: {
      totalAiReviews: user.usage?.totalAiReviews ?? 0,
      totalAiGenerates: user.usage?.totalAiGenerates ?? 0
    },
    avatarColor: user.avatarColor,
    headline: user.headline || "",
    bio: user.bio || "",
    githubUrl: user.githubUrl || "",
    websiteUrl: user.websiteUrl || "",
    preferredTheme: user.preferredTheme || "dark",
    isDemo: Boolean(user.isDemo),
    createdAt: user.createdAt,
    jti
  };
}

function isTokenInvalidatedByTimestamp(decoded, tokenValidAfter) {
  if (!tokenValidAfter || !decoded?.iat) return false;
  // Compare at second precision because JWT iat is whole seconds
  const issuedMs = decoded.iat * 1000;
  const cutoffMs = Math.floor(new Date(tokenValidAfter).getTime() / 1000) * 1000;
  return issuedMs < cutoffMs;
}

export async function requireAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(new AppError(401, "UNAUTHORIZED", "Authentication token is required"));
    }

    const env = getEnv();
    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    } catch {
      return next(new AppError(401, "INVALID_TOKEN", "Access token is invalid or expired"));
    }

    if (decoded.jti) {
      const revoked = await redisService.get(`revoked:jti:${decoded.jti}`);
      if (revoked) {
        return next(new AppError(401, "TOKEN_REVOKED", "Session has been signed out"));
      }
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user) {
      return next(new AppError(401, "UNAUTHORIZED", "User account no longer exists"));
    }

    if (user.isSuspended) {
      return next(
        new AppError(403, "ACCOUNT_SUSPENDED", "This account has been suspended by an administrator")
      );
    }

    if (isTokenInvalidatedByTimestamp(decoded, user.tokenValidAfter)) {
      return next(
        new AppError(401, "SESSION_INVALIDATED", "Session was invalidated; please sign in again")
      );
    }

    req.user = hydrateRequestUser(user, decoded.jti || null);
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
  }
  if (req.user.role !== "admin") {
    return next(new AppError(403, "ADMIN_REQUIRED", "Administrator privileges are required"));
  }
  return next();
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    const env = getEnv();
    try {
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
      if (decoded.jti && (await redisService.get(`revoked:jti:${decoded.jti}`))) {
        req.user = null;
        return next();
      }
      const user = await User.findById(decoded.sub).lean();
      if (user && !user.isSuspended && !isTokenInvalidatedByTimestamp(decoded, user.tokenValidAfter)) {
        req.user = hydrateRequestUser(user, decoded.jti || null);
      } else {
        req.user = null;
      }
    } catch {
      req.user = null;
    }
    return next();
  } catch (err) {
    return next(err);
  }
}
