import { AuditLog } from "../models/AuditLog.js";
import { logger } from "../config/logger.js";

export async function recordAuditEvent({
  action,
  actorId = null,
  actorEmail = "system",
  targetType = "system",
  targetId = "",
  summary,
  metadata = {},
  ip = ""
}) {
  try {
    await AuditLog.create({
      action,
      actorId,
      actorEmail,
      targetType,
      targetId: String(targetId || ""),
      summary: String(summary || action).slice(0, 300),
      metadata,
      ip: String(ip || "").slice(0, 80)
    });
  } catch (err) {
    logger.warn({ err: err.message, action }, "Failed to persist audit log entry");
  }
}
