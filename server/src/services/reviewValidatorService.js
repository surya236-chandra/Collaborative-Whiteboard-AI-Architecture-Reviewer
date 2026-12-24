import {
  AIReviewResponseSchema,
  GeneratedGraphSchema,
  NODE_META,
  NODE_TYPE_LIST,
  NODE_TYPES
} from "@archboard/shared";
import { logger } from "../config/logger.js";

const ALLOWED_ARCH_TYPES = new Set(NODE_TYPE_LIST);
const SUPPORTED_PATCH_OPS = new Set(["addNode", "addEdge", "removeEdge", "updateNode"]);

function normalizeSeverity(raw) {
  const s = String(raw || "medium").trim().toLowerCase();
  if (["high", "critical", "severe", "blocker", "p0", "p1"].includes(s)) return "high";
  if (["low", "minor", "info", "informational", "p3"].includes(s)) return "low";
  return "medium";
}

function normalizeCategory(raw) {
  const c = String(raw || "reliability").trim().toLowerCase();
  if (c.includes("secur") || c.includes("auth") || c.includes("privac")) return "security";
  if (c.includes("scal")) return "scalability";
  if (c.includes("perf") || c.includes("laten") || c.includes("cach") || c.includes("through")) {
    return "performance";
  }
  if (c.includes("maint") || c.includes("clean") || c.includes("code") || c.includes("ops")) {
    return "maintainability";
  }
  return "reliability";
}

function preNormalizeReviewPayload(raw) {
  if (!raw || typeof raw !== "object") return raw;

  const issues = Array.isArray(raw.issues)
    ? raw.issues
        .filter((i) => i && typeof i === "object")
        .slice(0, 12)
        .map((i, idx) => ({
          id: String(i.id || `iss_${idx + 1}`).slice(0, 64),
          severity: normalizeSeverity(i.severity),
          category: normalizeCategory(i.category),
          title: String(i.title || "Architectural finding").slice(0, 140),
          description: String(i.description || i.details || "See recommendation.").slice(0, 600),
          recommendation: String(i.recommendation || i.fix || "Refactor affected tier.").slice(0, 600),
          affectedNodeIds: Array.isArray(i.affectedNodeIds)
            ? i.affectedNodeIds.map((x) => String(x)).filter(Boolean)
            : [],
          affectedEdgeIds: Array.isArray(i.affectedEdgeIds)
            ? i.affectedEdgeIds.map((x) => String(x)).filter(Boolean)
            : []
        }))
    : [];

  const suggestedPatches = Array.isArray(raw.suggestedPatches)
    ? raw.suggestedPatches
        .filter((p) => p && typeof p === "object" && Array.isArray(p.operations))
        .slice(0, 5)
        .map((p, idx) => {
          const ops = p.operations
            .filter((op) => op && typeof op === "object" && SUPPORTED_PATCH_OPS.has(op.op))
            .map((op) => {
              if (op.op === "addNode") {
                const rawType = String(op.archType || "server").trim().toLowerCase();
                return {
                  op: "addNode",
                  tempId: String(op.tempId || `tmp_${idx}_${Math.random().toString(36).slice(2, 6)}`),
                  archType: ALLOWED_ARCH_TYPES.has(rawType) ? rawType : NODE_TYPES.SERVER,
                  label: String(op.label || "New Service").slice(0, 80),
                  ...(op.notes ? { notes: String(op.notes).slice(0, 400) } : {}),
                  ...(op.nearNodeId ? { nearNodeId: String(op.nearNodeId) } : {})
                };
              }
              if (op.op === "addEdge") {
                return {
                  op: "addEdge",
                  source: String(op.source || ""),
                  target: String(op.target || ""),
                  ...(op.label ? { label: String(op.label).slice(0, 60) } : {})
                };
              }
              if (op.op === "removeEdge") {
                return { op: "removeEdge", edgeId: String(op.edgeId || "") };
              }
              return {
                op: "updateNode",
                nodeId: String(op.nodeId || ""),
                ...(op.label ? { label: String(op.label).slice(0, 80) } : {}),
                ...(op.notes ? { notes: String(op.notes).slice(0, 400) } : {})
              };
            })
            .filter((op) => {
              if (op.op === "addEdge") return Boolean(op.source && op.target);
              if (op.op === "removeEdge") return Boolean(op.edgeId);
              if (op.op === "updateNode") return Boolean(op.nodeId);
              return true;
            });

          return {
            id: String(p.id || `patch_${idx + 1}`).slice(0, 64),
            title: String(p.title || "Apply Architecture Patch").slice(0, 120),
            rationale: String(p.rationale || "Improves topology resilience.").slice(0, 300),
            operations: ops
          };
        })
        .filter((p) => p.operations.length > 0)
    : [];

  const bp =
    raw.boilerplateCode && typeof raw.boilerplateCode === "object"
      ? {
          language: String(raw.boilerplateCode.language || "javascript").slice(0, 30),
          filename: String(raw.boilerplateCode.filename || "starter.js").slice(0, 80),
          code: String(raw.boilerplateCode.code || "// Architecture starter").slice(0, 8000)
        }
      : {
          language: "javascript",
          filename: "starter.js",
          code:
            typeof raw.boilerplateCode === "string"
              ? raw.boilerplateCode.slice(0, 8000)
              : "// Architecture starter"
        };

  return {
    score: Math.max(0, Math.min(100, Math.round(Number(raw.score ?? 50) || 50))),
    summary: String(raw.summary || "Architecture review completed.").slice(0, 1000),
    strengths: Array.isArray(raw.strengths)
      ? raw.strengths.map((s) => String(s)).filter(Boolean).slice(0, 8)
      : [],
    issues,
    suggestedPatches,
    boilerplateCode: bp
  };
}

export function sanitizePatch(patch, validNodeIds, validEdgeIds) {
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
  const normalized = preNormalizeReviewPayload(rawPayload);
  const parsed = AIReviewResponseSchema.safeParse(normalized);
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
