import { z } from "zod";
import {
  COLLABORATOR_ROLES,
  DELTA_OP_TYPES,
  FOCUS_MODES,
  ISSUE_CATEGORIES,
  LIMITS,
  NODE_TYPE_LIST,
  SEVERITIES
} from "./constants.js";

export function containsUnsafeMongoKeys(value) {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) {
    return value.some(containsUnsafeMongoKeys);
  }
  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key.includes(".")) {
      return true;
    }
    if (containsUnsafeMongoKeys(value[key])) {
      return true;
    }
  }
  return false;
}

const safeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid identifier format");

export const RegisterSchema = z
  .object({
    name: z.string().trim().min(2).max(LIMITS.MAX_NAME_LENGTH),
    email: z.string().trim().toLowerCase().email().max(160),
    password: z
      .string()
      .min(LIMITS.MIN_PASSWORD_LENGTH)
      .max(LIMITS.MAX_PASSWORD_LENGTH)
  })
  .strict();

export const LoginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(160),
    password: z.string().min(1).max(LIMITS.MAX_PASSWORD_LENGTH)
  })
  .strict();

export const EmailOtpRequestSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(160)
  })
  .strict();

export const EmailOtpVerifySchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(160),
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Verification code must be a 6-digit number")
  })
  .strict();

export const AdminUpdateQuotaSchema = z
  .object({
    maxBoards: z.number().int().min(1).max(500).optional(),
    maxAiReviewsPerHour: z.number().int().min(0).max(500).optional(),
    maxAiGeneratesPerHour: z.number().int().min(0).max(200).optional(),
    maxSnapshotsPerBoard: z.number().int().min(1).max(50).optional()
  })
  .strict();

export const AdminUpdateStatusSchema = z
  .object({
    isSuspended: z.boolean().optional(),
    isEmailVerified: z.boolean().optional(),
    role: z.enum(["user", "admin"]).optional()
  })
  .strict();

const safeOptionalHttpUrl = z
  .string()
  .trim()
  .max(200)
  .refine(
    (v) => v === "" || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v),
    "URL must start with http:// or https://"
  );

export const UpdateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(LIMITS.MAX_NAME_LENGTH).optional(),
    headline: z.string().trim().max(100).optional(),
    bio: z.string().trim().max(280).optional(),
    avatarColor: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, "Avatar color must be a valid 6-digit hex color")
      .optional(),
    githubUrl: safeOptionalHttpUrl.optional(),
    websiteUrl: safeOptionalHttpUrl.optional(),
    preferredTheme: z.enum(["dark", "light"]).optional()
  })
  .strict();

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(LIMITS.MAX_PASSWORD_LENGTH),
    newPassword: z
      .string()
      .min(LIMITS.MIN_PASSWORD_LENGTH)
      .max(LIMITS.MAX_PASSWORD_LENGTH)
  })
  .strict();

export const DeleteAccountSchema = z
  .object({
    confirmation: z.literal("DELETE"),
    password: z.string().max(LIMITS.MAX_PASSWORD_LENGTH).optional().default("")
  })
  .strict();

export const NodeDataSchema = z.object({
  label: z.string().max(LIMITS.MAX_NODE_LABEL_LENGTH).default(""),
  archType: z.enum(NODE_TYPE_LIST),
  notes: z.string().max(LIMITS.MAX_NODE_NOTES_LENGTH).optional().default(""),
  tag: z.string().max(40).optional().default("")
});

export const CanvasNodeSchema = z.object({
  id: safeIdSchema,
  type: z.enum(["archNode", "cloudZone", ...NODE_TYPE_LIST]).default("archNode"),
  position: z.object({
    x: z.number().finite().min(-100000).max(100000),
    y: z.number().finite().min(-100000).max(100000)
  }),
  parentId: safeIdSchema.optional(),
  extent: z.enum(["parent"]).optional(),
  style: z
    .object({
      width: z.number().positive().max(5000).optional(),
      height: z.number().positive().max(5000).optional()
    })
    .optional(),
  data: NodeDataSchema
});

export const CanvasEdgeSchema = z.object({
  id: safeIdSchema,
  source: safeIdSchema,
  target: safeIdSchema,
  sourceHandle: z.string().max(40).nullable().optional(),
  targetHandle: z.string().max(40).nullable().optional(),
  type: z.enum(["flowEdge", "smoothstep", "default", "straight"]).optional().default("flowEdge"),
  label: z.string().max(LIMITS.MAX_EDGE_LABEL_LENGTH).optional().default(""),
  animated: z.boolean().optional().default(true),
  data: z
    .object({
      protocol: z.string().max(32).optional()
    })
    .optional()
});

export const BoardCreateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1)
      .max(LIMITS.MAX_BOARD_TITLE_LENGTH)
      .optional()
      .default("Untitled Architecture"),
    templateId: z
      .enum(["mern-ecommerce", "rag-ai-pipeline", "realtime-chat", "flawed-monolith"])
      .optional()
  })
  .strict();

export const BoardUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(LIMITS.MAX_BOARD_TITLE_LENGTH).optional(),
    nodes: z.array(CanvasNodeSchema).max(LIMITS.MAX_NODES_PER_BOARD),
    edges: z.array(CanvasEdgeSchema).max(LIMITS.MAX_EDGES_PER_BOARD),
    expectedVersion: z.number().int().min(1)
  })
  .strict();

export const BoardSharingSchema = z
  .object({
    isPublicReadOnly: z.boolean().optional(),
    addCollaborator: z
      .object({
        email: z.string().trim().toLowerCase().email().max(160),
        role: z.enum(COLLABORATOR_ROLES).default("editor")
      })
      .strict()
      .optional(),
    updateCollaborator: z
      .object({
        userId: safeIdSchema,
        role: z.enum(COLLABORATOR_ROLES)
      })
      .strict()
      .optional(),
    removeCollaboratorId: safeIdSchema.optional()
  })
  .strict();

export const SnapshotCreateSchema = z
  .object({
    label: z.string().trim().min(1).max(LIMITS.MAX_SNAPSHOT_LABEL_LENGTH)
  })
  .strict();

export const AIReviewRequestSchema = z
  .object({
    boardId: safeIdSchema,
    roomId: safeIdSchema.optional(),
    nodes: z.array(CanvasNodeSchema).max(LIMITS.MAX_NODES_PER_BOARD),
    edges: z.array(CanvasEdgeSchema).max(LIMITS.MAX_EDGES_PER_BOARD),
    focusMode: z.enum(FOCUS_MODES).default("general"),
    customPrompt: z.string().max(LIMITS.MAX_CUSTOM_PROMPT_LENGTH).optional().default("")
  })
  .strict();

export const AIGenerateRequestSchema = z
  .object({
    roomId: safeIdSchema,
    prompt: z.string().trim().min(8).max(LIMITS.MAX_CUSTOM_PROMPT_LENGTH)
  })
  .strict();

export const CanvasPatchOpSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("addNode"),
    tempId: safeIdSchema,
    archType: z.enum(NODE_TYPE_LIST),
    label: z.string().trim().min(1).max(LIMITS.MAX_NODE_LABEL_LENGTH),
    notes: z.string().max(LIMITS.MAX_NODE_NOTES_LENGTH).optional().default(""),
    nearNodeId: safeIdSchema.optional()
  }),
  z.object({
    op: z.literal("addEdge"),
    source: safeIdSchema,
    target: safeIdSchema,
    label: z.string().max(LIMITS.MAX_EDGE_LABEL_LENGTH).optional().default("")
  }),
  z.object({
    op: z.literal("removeEdge"),
    edgeId: safeIdSchema
  }),
  z.object({
    op: z.literal("updateNode"),
    nodeId: safeIdSchema,
    label: z.string().trim().min(1).max(LIMITS.MAX_NODE_LABEL_LENGTH).optional(),
    notes: z.string().max(LIMITS.MAX_NODE_NOTES_LENGTH).optional()
  })
]);

export const SuggestedPatchSchema = z.object({
  id: safeIdSchema,
  title: z.string().trim().min(1).max(120),
  rationale: z.string().trim().min(1).max(300),
  operations: z.array(CanvasPatchOpSchema).min(1).max(8)
});

export const AIIssueSchema = z.object({
  id: safeIdSchema,
  severity: z.enum(SEVERITIES),
  category: z.enum(ISSUE_CATEGORIES),
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().min(1).max(600),
  recommendation: z.string().trim().min(1).max(600),
  affectedNodeIds: z.array(z.string().max(64)).max(20).default([]),
  affectedEdgeIds: z.array(z.string().max(64)).max(20).default([])
});

export const AIReviewResponseSchema = z.object({
  score: z.number().int().min(0).max(100),
  summary: z.string().trim().min(1).max(700),
  strengths: z.array(z.string().trim().min(1).max(240)).max(8).default([]),
  issues: z.array(AIIssueSchema).max(12).default([]),
  suggestedPatches: z.array(SuggestedPatchSchema).max(5).default([]),
  boilerplateCode: z.object({
    language: z.string().trim().min(1).max(32).default("javascript"),
    filename: z.string().trim().min(1).max(80).default("architecture-starter.js"),
    code: z.string().max(12000).default("")
  })
});

export const GeneratedGraphSchema = z.object({
  rationale: z.string().trim().min(1).max(500),
  nodes: z
    .array(
      z.object({
        id: safeIdSchema,
        archType: z.enum(NODE_TYPE_LIST),
        label: z.string().trim().min(1).max(LIMITS.MAX_NODE_LABEL_LENGTH),
        notes: z.string().max(LIMITS.MAX_NODE_NOTES_LENGTH).optional().default(""),
        tag: z.string().max(40).optional().default("")
      })
    )
    .min(2)
    .max(20),
  edges: z
    .array(
      z.object({
        id: safeIdSchema,
        source: safeIdSchema,
        target: safeIdSchema,
        label: z.string().max(LIMITS.MAX_EDGE_LABEL_LENGTH).optional().default("")
      })
    )
    .max(40)
});

// Socket.io payload contracts
export const JoinRoomSchema = z
  .object({
    roomId: safeIdSchema
  })
  .strict();

export const CanvasDeltaSchema = z
  .object({
    roomId: safeIdSchema,
    baseVersion: z.number().int().min(1),
    opType: z.enum(DELTA_OP_TYPES),
    payload: z.record(z.any())
  })
  .strict();

export const CursorMoveSchema = z
  .object({
    roomId: safeIdSchema,
    x: z.number().finite().min(-100000).max(100000),
    y: z.number().finite().min(-100000).max(100000)
  })
  .strict();

export const SelectionChangeSchema = z
  .object({
    roomId: safeIdSchema,
    selectedNodeIds: z.array(safeIdSchema).max(50)
  })
  .strict();

export const ViewportSyncSchema = z
  .object({
    roomId: safeIdSchema,
    x: z.number().finite().min(-100000).max(100000),
    y: z.number().finite().min(-100000).max(100000),
    zoom: z.number().finite().min(0.05).max(5)
  })
  .strict();

export const RoomChatSchema = z
  .object({
    roomId: safeIdSchema,
    message: z.string().trim().min(1).max(LIMITS.MAX_CHAT_MESSAGE_LENGTH),
    pinnedNodeId: safeIdSchema.nullable().optional()
  })
  .strict();

export const AICopilotRequestSchema = z
  .object({
    boardId: safeIdSchema,
    nodes: z.array(CanvasNodeSchema).max(LIMITS.MAX_NODES_PER_BOARD),
    edges: z.array(CanvasEdgeSchema).max(LIMITS.MAX_EDGES_PER_BOARD),
    question: z.string().trim().min(3).max(600)
  })
  .strict();

export const AIInterviewStartSchema = z
  .object({
    boardId: safeIdSchema,
    nodes: z.array(CanvasNodeSchema).max(LIMITS.MAX_NODES_PER_BOARD),
    edges: z.array(CanvasEdgeSchema).max(LIMITS.MAX_EDGES_PER_BOARD),
    level: z.enum(["mid", "senior", "staff"]).default("senior")
  })
  .strict();

export const AIInterviewGradeSchema = z
  .object({
    boardId: safeIdSchema,
    nodes: z.array(CanvasNodeSchema).max(LIMITS.MAX_NODES_PER_BOARD),
    edges: z.array(CanvasEdgeSchema).max(LIMITS.MAX_EDGES_PER_BOARD),
    question: z.string().trim().min(5).max(600),
    answer: z.string().trim().min(5).max(2000)
  })
  .strict();
