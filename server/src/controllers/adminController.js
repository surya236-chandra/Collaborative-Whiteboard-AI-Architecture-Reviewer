import { User } from "../models/User.js";
import { Board } from "../models/Board.js";
import { BoardSnapshot } from "../models/BoardSnapshot.js";
import { Review } from "../models/Review.js";
import { AuditLog } from "../models/AuditLog.js";
import { getEnv } from "../config/env.js";
import { isDbConnected } from "../config/db.js";
import { redisService } from "../services/redisService.js";
import { metricsService } from "../services/metricsService.js";
import { recordAuditEvent } from "../services/auditService.js";
import { AppError } from "../middleware/errorHandler.js";

export async function getAdminOverview(req, res, next) {
  try {
    const [totalUsers, verifiedUsers, demoUsers, suspendedUsers, totalBoards, totalReviews] =
      await Promise.all([
        User.countDocuments({}),
        User.countDocuments({ isEmailVerified: true }),
        User.countDocuments({ isDemo: true }),
        User.countDocuments({ isSuspended: true }),
        Board.countDocuments({}),
        Review.countDocuments({})
      ]);

    const env = getEnv();
    const relayReady = Boolean(env.EMAIL_RELAY_URL && env.EMAIL_RELAY_SECRET);
    const smtpReady = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
    const io = req.app.get("io");
    const realtime = io?.getRealtimeStats?.() || {
      activeRooms: 0,
      activeSockets: 0,
      redisPubSubActive: false
    };

    return res.status(200).json({
      overview: {
        totalUsers,
        verifiedUsers,
        demoUsers,
        suspendedUsers,
        totalBoards,
        totalReviews,
        adminEmail: env.ADMIN_EMAIL,
        dbConnected: isDbConnected(),
        redis: redisService.getStatus(),
        emailConfigured: relayReady || smtpReady,
        emailTransport: relayReady ? "https-relay" : smtpReady ? "smtp" : "dev-console",
        aiConfigured: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.length > 10),
        uptimeSeconds: Math.floor(process.uptime()),
        sre: metricsService.getSnapshot(realtime)
      }
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAllUsers(req, res, next) {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const filter = q
      ? {
          $or: [
            { email: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
            { name: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }
          ]
        }
      : {};

    const users = await User.find(filter).sort({ createdAt: -1 }).limit(100);

    const boardCountsAgg = await Board.aggregate([
      { $group: { _id: "$owner", count: { $sum: 1 } } }
    ]);
    const boardCountMap = new Map(boardCountsAgg.map((b) => [b._id.toString(), b.count]));

    const enriched = await Promise.all(
      users.map(async (u) => {
        const safe = u.toSafeJSON();
        const [hourlyReviews, hourlyGenerates] = await Promise.all([
          redisService.getNumber(`quota:review:${safe.id}`),
          redisService.getNumber(`quota:generate:${safe.id}`)
        ]);
        return {
          ...safe,
          boardsOwned: boardCountMap.get(safe.id) || 0,
          liveHourlyUsage: {
            aiReviews: hourlyReviews,
            aiGenerates: hourlyGenerates
          }
        };
      })
    );

    return res.status(200).json({ users: enriched });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserQuota(req, res, next) {
  try {
    const { userId } = req.params;
    const user = await User.findById(userId);
    if (!user) {
      return next(new AppError(404, "USER_NOT_FOUND", "User not found"));
    }

    const current = user.quota?.toObject?.() || {};
    user.quota = {
      maxBoards: req.body.maxBoards ?? current.maxBoards ?? 25,
      maxAiReviewsPerHour: req.body.maxAiReviewsPerHour ?? current.maxAiReviewsPerHour ?? 10,
      maxAiGeneratesPerHour: req.body.maxAiGeneratesPerHour ?? current.maxAiGeneratesPerHour ?? 5,
      maxSnapshotsPerBoard: req.body.maxSnapshotsPerBoard ?? current.maxSnapshotsPerBoard ?? 10
    };
    await user.save();

    await recordAuditEvent({
      action: "ADMIN_QUOTA_UPDATED",
      actorId: req.user.id,
      actorEmail: req.user.email,
      targetType: "user",
      targetId: user._id.toString(),
      summary: `Updated quota for ${user.email} (boards=${user.quota.maxBoards}, reviews/hr=${user.quota.maxAiReviewsPerHour})`,
      metadata: user.quota,
      ip: req.ip
    });

    return res.status(200).json({ user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    const { userId } = req.params;
    const user = await User.findById(userId);
    if (!user) {
      return next(new AppError(404, "USER_NOT_FOUND", "User not found"));
    }

    if (user._id.toString() === req.user.id) {
      if (req.body.isSuspended === true || req.body.role === "user") {
        return next(
          new AppError(400, "INVALID_ADMIN_ACTION", "Admin cannot suspend or demote themselves")
        );
      }
    }

    if (typeof req.body.isSuspended === "boolean") {
      user.isSuspended = req.body.isSuspended;
      if (req.body.isSuspended) {
        user.refreshTokenHash = null;
        user.tokenValidAfter = new Date();
      }
    }
    if (typeof req.body.isEmailVerified === "boolean") {
      user.isEmailVerified = req.body.isEmailVerified;
    }
    if (req.body.role) {
      user.role = req.body.role;
    }

    await user.save();

    await recordAuditEvent({
      action: "ADMIN_STATUS_UPDATED",
      actorId: req.user.id,
      actorEmail: req.user.email,
      targetType: "user",
      targetId: user._id.toString(),
      summary: `Updated account status for ${user.email} (role=${user.role}, verified=${user.isEmailVerified}, suspended=${user.isSuspended})`,
      metadata: req.body,
      ip: req.ip
    });

    return res.status(200).json({ user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function deleteUserAccount(req, res, next) {
  try {
    const { userId } = req.params;
    if (userId === req.user.id) {
      return next(new AppError(400, "INVALID_ADMIN_ACTION", "Admin cannot delete their own account"));
    }

    const user = await User.findById(userId).lean();
    if (!user) {
      return next(new AppError(404, "USER_NOT_FOUND", "User not found"));
    }

    const ownedBoards = await Board.find({ owner: userId }).select("_id").lean();
    const boardIds = ownedBoards.map((b) => b._id);

    await Promise.all([
      BoardSnapshot.deleteMany({ boardId: { $in: boardIds } }),
      Review.deleteMany({ boardId: { $in: boardIds } }),
      Board.deleteMany({ _id: { $in: boardIds } }),
      Board.updateMany(
        { "collaborators.user": userId },
        { $pull: { collaborators: { user: userId } } }
      ),
      User.deleteOne({ _id: userId })
    ]);

    await recordAuditEvent({
      action: "ADMIN_USER_DELETED",
      actorId: req.user.id,
      actorEmail: req.user.email,
      targetType: "user",
      targetId: userId,
      summary: `Deleted user ${user.email} and ${boardIds.length} owned board(s)`,
      ip: req.ip
    });

    return res.status(200).json({ message: "User and owned workspace resources deleted" });
  } catch (err) {
    return next(err);
  }
}

export async function listAllBoards(_req, res, next) {
  try {
    const boards = await Board.find({})
      .sort({ updatedAt: -1 })
      .limit(100)
      .populate("owner", "name email role")
      .lean();

    return res.status(200).json({
      boards: boards.map((b) => ({
        id: b._id.toString(),
        roomId: b.roomId,
        title: b.title,
        owner: b.owner
          ? { id: b.owner._id.toString(), name: b.owner.name, email: b.owner.email }
          : null,
        nodeCount: (b.nodes || []).length,
        edgeCount: (b.edges || []).length,
        version: b.version,
        isPublicReadOnly: Boolean(b.isPublicReadOnly),
        lastReviewScore: b.lastReviewScore,
        updatedAt: b.updatedAt
      }))
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAuditLogs(_req, res, next) {
  try {
    const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(100).lean();
    return res.status(200).json({
      logs: logs.map((l) => ({
        id: l._id.toString(),
        action: l.action,
        actorEmail: l.actorEmail,
        targetType: l.targetType,
        targetId: l.targetId,
        summary: l.summary,
        ip: l.ip,
        createdAt: l.createdAt
      }))
    });
  } catch (err) {
    return next(err);
  }
}
