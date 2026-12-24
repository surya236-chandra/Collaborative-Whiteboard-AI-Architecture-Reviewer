import mongoose from "mongoose";
import { AI_PROVIDERS, FOCUS_MODES, ISSUE_CATEGORIES, LIMITS, SEVERITIES } from "@archboard/shared";

const reviewSchema = new mongoose.Schema({
  boardId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Board",
    required: true,
    index: true
  },
  requestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  graphHash: {
    type: String,
    required: true,
    index: true
  },
  focusMode: {
    type: String,
    enum: FOCUS_MODES,
    default: "general"
  },
  customPrompt: {
    type: String,
    default: "",
    maxlength: LIMITS.MAX_CUSTOM_PROMPT_LENGTH
  },
  provider: {
    type: String,
    enum: AI_PROVIDERS,
    required: true
  },
  score: {
    type: Number,
    min: 0,
    max: 100,
    required: true
  },
  summary: {
    type: String,
    required: true
  },
  strengths: {
    type: [String],
    default: []
  },
  staticFindings: {
    type: [
      {
        ruleId: String,
        severity: { type: String, enum: SEVERITIES },
        title: String,
        affectedNodeIds: [String],
        affectedEdgeIds: [String]
      }
    ],
    default: []
  },
  issues: {
    type: [
      {
        id: String,
        severity: { type: String, enum: SEVERITIES },
        category: { type: String, enum: ISSUE_CATEGORIES },
        title: String,
        description: String,
        recommendation: String,
        affectedNodeIds: [String],
        affectedEdgeIds: [String]
      }
    ],
    default: []
  },
  suggestedPatches: {
    type: [
      {
        id: String,
        title: String,
        rationale: String,
        operations: [mongoose.Schema.Types.Mixed]
      }
    ],
    default: []
  },
  boilerplateCode: {
    language: { type: String, default: "javascript" },
    filename: { type: String, default: "architecture-starter.js" },
    code: { type: String, default: "" }
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

reviewSchema.index({ boardId: 1, graphHash: 1, createdAt: -1 });

export const Review = mongoose.models.Review || mongoose.model("Review", reviewSchema);
