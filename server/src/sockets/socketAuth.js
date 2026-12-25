import jwt from "jsonwebtoken";
import { getEnv } from "../config/env.js";
import { User } from "../models/User.js";
import { redisService } from "../services/redisService.js";

export async function socketAuthMiddleware(socket, next) {
  try {
    const token =
      socket.handshake?.auth?.token ||
      (typeof socket.handshake?.headers?.authorization === "string" &&
      socket.handshake.headers.authorization.startsWith("Bearer ")
        ? socket.handshake.headers.authorization.slice(7).trim()
        : null);

    // Allow tokenless guest sockets ONLY for public read-only board checks in join-room
    if (!token) {
      socket.data.user = {
        id: `guest_${socket.id.slice(0, 8)}`,
        name: "Guest Viewer",
        color: "#4DD2C6",
        isGuest: true
      };
      return next();
    }

    const env = getEnv();
    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    } catch {
      return next(new Error("UNAUTHORIZED"));
    }

    // EDGE-01: Reject access tokens revoked via logout in Redis
    if (decoded.jti) {
      const revoked = await redisService.get(`revoked:jti:${decoded.jti}`);
      if (revoked) {
        return next(new Error("UNAUTHORIZED"));
      }
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user || user.isSuspended) {
      return next(new Error("UNAUTHORIZED"));
    }

    // EDGE-02: Reject tokens issued before password change / sign-out-all-devices
    if (user.tokenValidAfter && decoded.iat) {
      const cutoffMs = Math.floor(new Date(user.tokenValidAfter).getTime() / 1000) * 1000;
      if (decoded.iat * 1000 < cutoffMs) {
        return next(new Error("UNAUTHORIZED"));
      }
    }

    socket.data.user = {
      id: user._id.toString(),
      name: user.name,
      color: user.avatarColor || "#4DD2C6",
      isGuest: false
    };
    return next();
  } catch {
    return next(new Error("UNAUTHORIZED"));
  }
}
