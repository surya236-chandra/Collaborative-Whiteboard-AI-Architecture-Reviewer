import mongoose from "mongoose";
import { COLLABORATOR_ROLES, LIMITS } from "@archboard/shared";

const collaboratorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    role: {
      type: String,
      enum: COLLABORATOR_ROLES,
      default: "editor"
    },
    addedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const boardSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      default: "Untitled Architecture",
      trim: true,
      maxlength: LIMITS.MAX_BOARD_TITLE_LENGTH
    },
    roomId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    collaborators: {
      type: [collaboratorSchema],
      default: []
    },
    isPublicReadOnly: {
      type: Boolean,
      default: false
    },
    version: {
      type: Number,
      required: true,
      default: 1,
      min: 1
    },
    nodes: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    edges: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    lastReviewScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null
    },
    templateId: {
      type: String,
      default: null
    }
  },
  { timestamps: true }
);

boardSchema.index({ "collaborators.user": 1, updatedAt: -1 });

export const Board = mongoose.models.Board || mongoose.model("Board", boardSchema);
