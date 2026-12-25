import mongoose from "mongoose";
import { AVATAR_COLORS, LIMITS } from "@archboard/shared";

const userQuotaSchema = new mongoose.Schema(
  {
    maxBoards: { type: Number, default: LIMITS.MAX_BOARDS_PER_USER, min: 1, max: 500 },
    maxAiReviewsPerHour: { type: Number, default: 10, min: 0, max: 500 },
    maxAiGeneratesPerHour: { type: Number, default: 5, min: 0, max: 200 },
    maxSnapshotsPerBoard: { type: Number, default: LIMITS.MAX_SNAPSHOTS_PER_BOARD, min: 1, max: 50 }
  },
  { _id: false }
);

const userUsageSchema = new mongoose.Schema(
  {
    totalAiReviews: { type: Number, default: 0, min: 0 },
    totalAiGenerates: { type: Number, default: 0, min: 0 },
    lastActiveAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: LIMITS.MAX_NAME_LENGTH
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
      index: true
    },
    isEmailVerified: {
      type: Boolean,
      default: false
    },
    isSuspended: {
      type: Boolean,
      default: false
    },
    quota: {
      type: userQuotaSchema,
      default: () => ({})
    },
    usage: {
      type: userUsageSchema,
      default: () => ({})
    },
    avatarColor: {
      type: String,
      required: true,
      default: () => AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]
    },
    headline: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100
    },
    bio: {
      type: String,
      trim: true,
      default: "",
      maxlength: 280
    },
    githubUrl: {
      type: String,
      trim: true,
      default: "",
      maxlength: 200
    },
    websiteUrl: {
      type: String,
      trim: true,
      default: "",
      maxlength: 200
    },
    preferredTheme: {
      type: String,
      enum: ["dark", "light"],
      default: "dark"
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true
    },
    refreshTokenHash: {
      type: String,
      default: null,
      select: false
    },
    tokenValidAfter: {
      type: Date,
      default: null
    },
    demoExpiresAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

userSchema.index({ demoExpiresAt: 1 }, { expireAfterSeconds: 0 });

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role || "user",
    isEmailVerified: Boolean(this.isEmailVerified),
    isSuspended: Boolean(this.isSuspended),
    quota: {
      maxBoards: this.quota?.maxBoards ?? LIMITS.MAX_BOARDS_PER_USER,
      maxAiReviewsPerHour: this.quota?.maxAiReviewsPerHour ?? 10,
      maxAiGeneratesPerHour: this.quota?.maxAiGeneratesPerHour ?? 5,
      maxSnapshotsPerBoard: this.quota?.maxSnapshotsPerBoard ?? LIMITS.MAX_SNAPSHOTS_PER_BOARD
    },
    usage: {
      totalAiReviews: this.usage?.totalAiReviews ?? 0,
      totalAiGenerates: this.usage?.totalAiGenerates ?? 0,
      lastActiveAt: this.usage?.lastActiveAt ?? this.updatedAt
    },
    avatarColor: this.avatarColor,
    headline: this.headline || "",
    bio: this.bio || "",
    githubUrl: this.githubUrl || "",
    websiteUrl: this.websiteUrl || "",
    preferredTheme: this.preferredTheme || "dark",
    isDemo: this.isDemo,
    createdAt: this.createdAt
  };
};

export const User = mongoose.models.User || mongoose.model("User", userSchema);
