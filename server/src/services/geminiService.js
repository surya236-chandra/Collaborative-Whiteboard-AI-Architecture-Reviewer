import { GoogleGenAI } from "@google/genai";
import { NODE_TYPES, serializeGraphForAI } from "@archboard/shared";
import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import {
  buildGenerateSystemInstruction,
  buildReviewSystemInstruction,
  buildSandboxedGeneratePrompt,
  buildSandboxedReviewPrompt
} from "./promptGuardService.js";
import { validateAndGroundReview, validateGeneratedGraph } from "./reviewValidatorService.js";

function extractJsonText(rawText = "") {
  const trimmed = String(rawText || "").trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function createGeminiClient(apiKey) {
  if (!apiKey || apiKey.trim().length <= 10) return null;
  const trimmed = apiKey.trim();
  // Support both Vertex AI Express Mode API keys ("AQ....") and AI Studio keys ("AIza...")
  if (trimmed.startsWith("AQ.")) {
    return new GoogleGenAI({ vertexai: true, apiKey: trimmed });
  }
  return new GoogleGenAI({ apiKey: trimmed });
}

export function buildStaticFallbackReview({ boardTitle, nodes, edges, analysis, focusMode }) {
  const findings = analysis.findings || [];
  const suggestedPatches = [];

  // Build real, executable 1-click patches for common detected anti-patterns
  const directDbFinding = findings.find((f) => f.ruleId === "RULE-01");
  if (directDbFinding && directDbFinding.affectedNodeIds.length >= 2) {
    const [clientId, dbId] = directDbFinding.affectedNodeIds;
    const badEdgeId = directDbFinding.affectedEdgeIds?.[0];
    const ops = [
      {
        op: "addNode",
        tempId: "patch_gw_1",
        archType: NODE_TYPES.API_GATEWAY,
        label: "Secure API Gateway",
        notes: "Enforces JWT auth, Zod validation, and rate limits",
        nearNodeId: clientId
      },
      { op: "addEdge", source: clientId, target: "patch_gw_1", label: "HTTPS + JWT" },
      { op: "addEdge", source: "patch_gw_1", target: dbId, label: "Authorized Query" }
    ];
    if (badEdgeId) ops.push({ op: "removeEdge", edgeId: badEdgeId });
    suggestedPatches.push({
      id: "patch_fix_direct_db",
      title: "Insert Secure API Gateway & Remove Direct DB Link",
      rationale: "Eliminates direct client-to-database exposure by routing requests through an authenticated gateway.",
      operations: ops
    });
  }

  const spofFinding = findings.find((f) => f.ruleId === "RULE-02");
  if (spofFinding && spofFinding.affectedNodeIds.length >= 1) {
    const srvId = spofFinding.affectedNodeIds[0];
    suggestedPatches.push({
      id: "patch_add_lb",
      title: "Add Edge Load Balancer Before Compute Tier",
      rationale: "Removes single point of failure by placing an L7 load balancer upstream of your backend.",
      operations: [
        {
          op: "addNode",
          tempId: "patch_lb_1",
          archType: NODE_TYPES.LOAD_BALANCER,
          label: "L7 Load Balancer",
          notes: "Health checks + multi-replica traffic distribution",
          nearNodeId: srvId
        },
        { op: "addEdge", source: "patch_lb_1", target: srvId, label: "Round Robin" }
      ]
    });
  }

  const cacheFinding = findings.find((f) => f.ruleId === "RULE-04");
  if (cacheFinding && cacheFinding.affectedNodeIds.length >= 1) {
    const dbId = cacheFinding.affectedNodeIds[0];
    const firstServer = nodes.find((n) => (n.data?.archType || n.type) === NODE_TYPES.SERVER);
    const ops = [
      {
        op: "addNode",
        tempId: "patch_redis_1",
        archType: NODE_TYPES.CACHE,
        label: "Redis Read Cache",
        notes: "Read-through cache with 300s TTL",
        nearNodeId: dbId
      }
    ];
    if (firstServer) {
      ops.push({ op: "addEdge", source: firstServer.id, target: "patch_redis_1", label: "Cache Hit" });
    }
    suggestedPatches.push({
      id: "patch_add_cache",
      title: "Add Redis Read-Through Cache",
      rationale: "Reduces hot read load and connection saturation against your primary database.",
      operations: ops
    });
  }

  const strengths = [];
  if (analysis.metrics.hasLoadBalancer) strengths.push("Edge load balancing protects compute availability.");
  if (analysis.metrics.hasApiGateway) strengths.push("API Gateway centralizes authentication and rate limiting.");
  if (analysis.metrics.hasCache) strengths.push("Dedicated caching tier reduces primary database read latency.");
  if (analysis.metrics.hasQueue) strengths.push("Async message queue decouples long-running workloads.");
  if (strengths.length === 0) {
    strengths.push("Clear visual topology capturing key system actors and data pathways.");
  }

  const hasRedis = analysis.metrics.hasCache;
  const code = `// Starter architecture scaffold for "${boardTitle}" (${focusMode} mode)
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

const app = express();
app.use(helmet());
app.use(express.json({ limit: "100kb" }));
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", components: ${analysis.metrics.nodeCount}, cacheEnabled: ${hasRedis} });
});

export default app;
`;

  const summary =
    findings.length === 0
      ? `Verified deterministic architecture audit (${analysis.metrics.nodeCount} components, ${analysis.metrics.edgeCount} flows): zero structural anti-patterns detected.`
      : `Deterministic audit found ${findings.length} structural issue(s) across ${analysis.metrics.nodeCount} components (baseline score ${analysis.deterministicScore}/100). Apply the suggested patches to harden resilience and security.`;

  return validateAndGroundReview(
    {
      score: analysis.deterministicScore,
      summary,
      strengths,
      issues: findings.map((f, idx) => ({
        id: `static_${f.ruleId}_${idx + 1}`,
        severity: f.severity,
        category: f.category || "reliability",
        title: `${f.ruleId}: ${f.title}`,
        description: f.description,
        recommendation: f.recommendation,
        affectedNodeIds: f.affectedNodeIds || [],
        affectedEdgeIds: f.affectedEdgeIds || []
      })),
      suggestedPatches,
      boilerplateCode: {
        language: "javascript",
        filename: "server-starter.js",
        code
      }
    },
    { nodes, edges, analysis }
  );
}

function buildStaticGeneratedFallback(prompt) {
  const cleanTitle = prompt.trim().slice(0, 60);
  return validateGeneratedGraph({
    rationale: `Deterministic starter architecture synthesized for "${cleanTitle}" (configure GEMINI_API_KEY for live Gemini generation).`,
    nodes: [
      { id: "gen_client", archType: "client", label: "Web & Mobile Client", tag: "HTTPS · SPA", notes: "End-user interface" },
      { id: "gen_lb", archType: "load_balancer", label: "Edge Load Balancer", tag: "TLS · L7", notes: "Distributes ingress traffic" },
      { id: "gen_gw", archType: "api_gateway", label: "API Gateway", tag: "JWT · RATE", notes: "Auth & quota enforcement" },
      { id: "gen_srv", archType: "server", label: "Core Domain Service", tag: "NODE · API", notes: cleanTitle },
      { id: "gen_cache", archType: "cache", label: "Redis Cache", tag: "TTL · 300s", notes: "Hot read cache" },
      { id: "gen_queue", archType: "queue", label: "Async Event Broker", tag: "JOBS · ASYNC", notes: "Background processing" },
      { id: "gen_db", archType: "database", label: "Primary Database", tag: "PERSISTENT", notes: "Durable system of record" }
    ],
    edges: [
      { id: "ge_1", source: "gen_client", target: "gen_lb", label: "HTTPS" },
      { id: "ge_2", source: "gen_lb", target: "gen_gw", label: "Route" },
      { id: "ge_3", source: "gen_gw", target: "gen_srv", label: "Authorized" },
      { id: "ge_4", source: "gen_srv", target: "gen_cache", label: "Read-Through" },
      { id: "ge_5", source: "gen_srv", target: "gen_db", label: "Persist" },
      { id: "ge_6", source: "gen_srv", target: "gen_queue", label: "Publish Event" }
    ]
  });
}

async function invokeGeminiJson({ aiClient, model, systemInstruction, userPrompt }) {
  const response = await aiClient.models.generateContent({
    model,
    contents: userPrompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      temperature: 0.2
    }
  });
  const text = extractJsonText(response?.text || "");
  return JSON.parse(text);
}

export async function runArchitectureReview({
  boardTitle,
  nodes,
  edges,
  focusMode,
  customPrompt,
  analysis,
  aiClientOverride = null
}) {
  const env = getEnv();
  const aiClient = aiClientOverride || createGeminiClient(env.GEMINI_API_KEY);

  if (!aiClient) {
    return {
      provider: "static-fallback",
      review: buildStaticFallbackReview({ boardTitle, nodes, edges, analysis, focusMode })
    };
  }

  const serializedGraph = serializeGraphForAI({ boardTitle, nodes, edges, focusMode, analysis });
  const systemInstruction = buildReviewSystemInstruction();
  const userPrompt = buildSandboxedReviewPrompt({ serializedGraph, customPrompt });

  const modelsToTry = [env.GEMINI_PRIMARY_MODEL, env.GEMINI_FALLBACK_MODEL];

  for (const model of modelsToTry) {
    try {
      const raw = await invokeGeminiJson({ aiClient, model, systemInstruction, userPrompt });
      const grounded = validateAndGroundReview(raw, { nodes, edges, analysis });
      const provider =
        model === "gemini-2.5-flash-lite" ? "gemini-2.5-flash-lite" : "gemini-2.5-flash";
      return { provider, review: grounded };
    } catch (err) {
      logger.warn({ err: err.message, model }, "Gemini review attempt failed; trying next fallback");
    }
  }

  return {
    provider: "static-fallback",
    review: buildStaticFallbackReview({ boardTitle, nodes, edges, analysis, focusMode })
  };
}

export async function generateArchitectureFromPrompt({ prompt, aiClientOverride = null }) {
  const env = getEnv();
  const aiClient = aiClientOverride || createGeminiClient(env.GEMINI_API_KEY);

  if (!aiClient) {
    return {
      provider: "static-fallback",
      ...buildStaticGeneratedFallback(prompt)
    };
  }

  const systemInstruction = buildGenerateSystemInstruction();
  const userPrompt = buildSandboxedGeneratePrompt(prompt);
  const modelsToTry = [env.GEMINI_PRIMARY_MODEL, env.GEMINI_FALLBACK_MODEL];

  for (const model of modelsToTry) {
    try {
      const raw = await invokeGeminiJson({ aiClient, model, systemInstruction, userPrompt });
      const validated = validateGeneratedGraph(raw);
      const provider =
        model === "gemini-2.5-flash-lite" ? "gemini-2.5-flash-lite" : "gemini-2.5-flash";
      return { provider, ...validated };
    } catch (err) {
      logger.warn({ err: err.message, model }, "Gemini generate attempt failed; trying fallback");
    }
  }

  return {
    provider: "static-fallback",
    ...buildStaticGeneratedFallback(prompt)
  };
}
