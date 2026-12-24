import {
  AIReviewResponseSchema,
  GeneratedGraphSchema,
  NODE_META,
  NODE_TYPE_LIST,
  NODE_TYPES
} from "@archboard/shared";
import { logger } from "../config/logger.js";

const ALLOWED_ARCH_TYPES = new Set(NODE_TYPE_LIST);

function sanitizePatch(patch, validNodeIds, validEdgeIds) {
  if (!patch || !Array.isArray(patch.operations)) return null;

  const tempIds = new Set();
  const safeOps = [];

  for (const op of patch.operations) {
    if (!op || typeof op !== "object") continue;

    if (op.op === "addNode") {
      if (!ALLOWED_ARCH_TYPES.has(op.archType) || !op.tempId || !op.label) continue;
      tempIds.add(op.tempId);
      safeOps.push({
        op: "addNode",
        tempId: op.tempId,
        archType: op.archType,
        label: op.label,
        notes: op.notes || "",
        ...(op.nearNodeId && validNodeIds.has(op.nearNodeId) ? { nearNodeId: op.nearNodeId } : {})
      });
    } else if (op.op === "addEdge") {
      const srcValid = validNodeIds.has(op.source) || tempIds.has(op.source);
      const tgtValid = validNodeIds.has(op.target) || tempIds.has(op.target);
      if (srcValid && tgtValid && op.source !== op.target) {
        safeOps.push({
          op: "addEdge",
          source: op.source,
          target: op.target,
          label: op.label || ""
        });
      }
    } else if (op.op === "removeEdge") {
      if (validEdgeIds.has(op.edgeId)) {
        safeOps.push({ op: "removeEdge", edgeId: op.edgeId });
      }
    } else if (op.op === "updateNode") {
      if (validNodeIds.has(op.nodeId)) {
        safeOps.push(op);
      }
    }
  }

  if (safeOps.length === 0) return null;
  return {
    id: patch.id,
    title: patch.title,
    rationale: patch.rationale,
    operations: safeOps
  };
}

export function validateAndGroundReview(rawPayload, { nodes = [], edges = [], analysis }) {
  const parsed = AIReviewResponseSchema.safeParse(rawPayload);
  if (!parsed.success) {
    throw new Error(
      `AI review failed schema validation: ${parsed.error.issues.map((i) => i.message).join("; ")}`
    );
  }

  const validNodeIds = new Set(nodes.map((n) => n.id));
  const validEdgeIds = new Set(edges.map((e) => e.id));
  let hallucinatedIdsStripped = 0;

  const groundedIssues = parsed.data.issues.map((issue) => {
    const cleanNodes = issue.affectedNodeIds.filter((id) => {
      const ok = validNodeIds.has(id);
      if (!ok) hallucinatedIdsStripped++;
      return ok;
    });
    const cleanEdges = issue.affectedEdgeIds.filter((id) => {
      const ok = validEdgeIds.has(id);
      if (!ok) hallucinatedIdsStripped++;
      return ok;
    });
    return {
      ...issue,
      affectedNodeIds: cleanNodes,
      affectedEdgeIds: cleanEdges
    };
  });

  if (hallucinatedIdsStripped > 0) {
    logger.warn({ hallucinatedIdsStripped }, "Stripped ungrounded node/edge IDs from AI review");
  }

  const groundedPatches = parsed.data.suggestedPatches
    .map((p) => sanitizePatch(p, validNodeIds, validEdgeIds))
    .filter(Boolean);

  // AI-04: Enforce deterministic score ceiling when direct Client -> DB security leak exists
  let score = parsed.data.score;
  if (analysis?.metrics?.hasDirectClientDb) {
    score = Math.min(score, 65);
  }

  return {
    ...parsed.data,
    score,
    issues: groundedIssues,
    suggestedPatches: groundedPatches
  };
}

export function validateGeneratedGraph(rawPayload) {
  // Normalize unknown archTypes cleanly before strict schema check
  const preNormalized = {
    rationale: rawPayload?.rationale || "Generated architecture blueprint",
    nodes: Array.isArray(rawPayload?.nodes)
      ? rawPayload.nodes.slice(0, 18).map((n, idx) => ({
          id: String(n?.id || `gen_n_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_"),
          archType: ALLOWED_ARCH_TYPES.has(n?.archType) ? n.archType : NODE_TYPES.SERVER,
          label: String(n?.label || `Component ${idx + 1}`).slice(0, 80),
          notes: String(n?.notes || "").slice(0, 400),
          tag: String(n?.tag || "").slice(0, 40)
        }))
      : [],
    edges: Array.isArray(rawPayload?.edges)
      ? rawPayload.edges.slice(0, 30).map((e, idx) => ({
          id: String(e?.id || `gen_e_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_"),
          source: String(e?.source || "").replace(/[^a-zA-Z0-9_-]/g, "_"),
          target: String(e?.target || "").replace(/[^a-zA-Z0-9_-]/g, "_"),
          label: String(e?.label || "").slice(0, 60)
        }))
      : []
  };

  const nodeIdSet = new Set(preNormalized.nodes.map((n) => n.id));
  preNormalized.edges = preNormalized.edges.filter(
    (e) => nodeIdSet.has(e.source) && nodeIdSet.has(e.target) && e.source !== e.target
  );

  const parsed = GeneratedGraphSchema.safeParse(preNormalized);
  if (!parsed.success) {
    throw new Error("Generated architecture graph failed schema validation");
  }

  const canvasNodes = parsed.data.nodes.map((n, idx) => {
    const meta = NODE_META[n.archType] || NODE_META.server;
    return {
      id: n.id,
      type: n.archType === NODE_TYPES.ZONE ? "cloudZone" : "archNode",
      position: { x: 80 + (idx % 4) * 260, y: 100 + Math.floor(idx / 4) * 160 },
      data: {
        label: n.label,
        archType: n.archType,
        tag: n.tag || meta.defaultTag,
        notes: n.notes || ""
      }
    };
  });

  const canvasEdges = parsed.data.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    type: "flowEdge",
    label: e.label || "",
    animated: true
  }));

  return {
    rationale: parsed.data.rationale,
    nodes: canvasNodes,
    edges: canvasEdges
  };
}
