import mongoose from "mongoose";
import { LIMITS } from "@archboard/shared";

const boardSnapshotSchema = new mongoose.Schema({
  boardId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Board",
    required: true,
    index: true
  },
  roomId: {
    type: String,
    required: true,
    index: true
  },
  label: {
    type: String,
    required: true,
    trim: true,
    maxlength: LIMITS.MAX_SNAPSHOT_LABEL_LENGTH
  },
  version: {
    type: Number,
    required: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  nodes: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  edges: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

boardSnapshotSchema.index({ boardId: 1, createdAt: -1 });

export const BoardSnapshot =
  mongoose.models.BoardSnapshot || mongoose.model("BoardSnapshot", boardSnapshotSchema);
