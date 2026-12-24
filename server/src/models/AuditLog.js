import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
    maxlength: 80,
    index: true
  },
  actorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },
  actorEmail: {
    type: String,
    default: "system",
    maxlength: 160
  },
  targetType: {
    type: String,
    default: "system",
    maxlength: 40
  },
  targetId: {
    type: String,
    default: "",
    maxlength: 80
  },
  summary: {
    type: String,
    required: true,
    maxlength: 300
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  ip: {
    type: String,
    default: "",
    maxlength: 80
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// 30-day TTL keeps Atlas M0 512MB storage permanently bounded
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export const AuditLog = mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
