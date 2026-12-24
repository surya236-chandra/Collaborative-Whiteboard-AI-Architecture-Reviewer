import { GoogleGenAI } from "@google/genai";
import { AI_PROVIDERS, NODE_TYPES, serializeGraphForAI } from "@archboard/shared";
import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import {
  buildCopilotSystemInstruction,
  buildGenerateSystemInstruction,
  buildInterviewGradeSystemInstruction,
  buildInterviewStartSystemInstruction,
  buildReviewSystemInstruction,
  buildSandboxedCopilotPrompt,
  buildSandboxedGeneratePrompt,
  buildSandboxedInterviewGradePrompt,
  buildSandboxedInterviewStartPrompt,
  buildSandboxedReviewPrompt
} from "./promptGuardService.js";
import {
  sanitizePatch,
  validateAndGroundReview,
  validateGeneratedGraph
} from "./reviewValidatorService.js";

function extractJsonText(rawText = "") {
  const trimmed = String(rawText || "").trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function createGeminiClient(apiKey) {
  if (!apiKey || apiKey.trim().length <= 10) return null;
  // Works with both current AI Studio ("AQ....") and legacy ("AIza...") Gemini Developer API keys
  return new GoogleGenAI({ apiKey: apiKey.trim() });
}

function normalizeProviderName(model) {
  return AI_PROVIDERS.includes(model) ? model : "gemini-3.5-flash-lite";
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
      return { provider: normalizeProviderName(model), review: grounded };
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
      return { provider: normalizeProviderName(model), ...validated };
    } catch (err) {
      logger.warn({ err: err.message, model }, "Gemini generate attempt failed; trying fallback");
    }
  }

  return {
    provider: "static-fallback",
    ...buildStaticGeneratedFallback(prompt)
  };
}

function normalizeCopilotResult(raw, { nodes, edges }) {
  const validNodeIds = new Set(nodes.map((n) => n.id));
  const validEdgeIds = new Set(edges.map((e) => e.id));
  const referencedNodeIds = Array.isArray(raw?.referencedNodeIds)
    ? raw.referencedNodeIds.map((x) => String(x)).filter((id) => validNodeIds.has(id))
    : [];

  let suggestedPatch = null;
  if (raw?.suggestedPatch && typeof raw.suggestedPatch === "object") {
    const candidate = {
      id: String(raw.suggestedPatch.id || `copilot_${Date.now().toString(36)}`).replace(
        /[^a-zA-Z0-9_-]/g,
        "_"
      ),
      title: String(raw.suggestedPatch.title || "Apply Co-Pilot Architecture Change").slice(0, 120),
      rationale: String(raw.suggestedPatch.rationale || "Suggested by ArchBoard Co-Pilot.").slice(
        0,
        300
      ),
      operations: Array.isArray(raw.suggestedPatch.operations) ? raw.suggestedPatch.operations : []
    };
    suggestedPatch = sanitizePatch(candidate, validNodeIds, validEdgeIds);
  }

  return {
    answer: String(raw?.answer || "Reviewed your current blueprint.").slice(0, 2200),
    referencedNodeIds,
    suggestedPatch
  };
}

export async function runArchitectureCopilot({
  boardTitle,
  nodes,
  edges,
  analysis,
  question,
  aiClientOverride = null
}) {
  const env = getEnv();
  const aiClient = aiClientOverride || createGeminiClient(env.GEMINI_API_KEY);
  const serializedGraph = serializeGraphForAI({
    boardTitle,
    nodes,
    edges,
    focusMode: "general",
    analysis
  });

  if (aiClient) {
    const systemInstruction = buildCopilotSystemInstruction();
    const userPrompt = buildSandboxedCopilotPrompt({ serializedGraph, question });
    const modelsToTry = [env.GEMINI_PRIMARY_MODEL, env.GEMINI_FALLBACK_MODEL];

    for (const model of modelsToTry) {
      try {
        const raw = await invokeGeminiJson({ aiClient, model, systemInstruction, userPrompt });
        return {
          provider: normalizeProviderName(model),
          ...normalizeCopilotResult(raw, { nodes, edges })
        };
      } catch (err) {
        logger.warn({ err: err.message, model }, "Gemini copilot attempt failed; trying fallback");
      }
    }
  }

  // Deterministic Co-Pilot fallback
  const fallbackReview = buildStaticFallbackReview({
    boardTitle,
    nodes,
    edges,
    analysis,
    focusMode: "general"
  });
  const topFinding = analysis.findings?.[0];
  const answer = topFinding
    ? `On "${boardTitle}" (${analysis.metrics.nodeCount} nodes), the highest-priority architectural focus related to your question is ${topFinding.ruleId} (${topFinding.title}): ${topFinding.recommendation}`
    : `Your "${boardTitle}" topology (${analysis.metrics.nodeCount} nodes, ${analysis.metrics.edgeCount} connections) passes all 8 deterministic checks. Consider adding horizontal load balancing, Redis caching, or async queues if scaling past 10k RPS.`;

  return {
    provider: "static-fallback",
    answer,
    referencedNodeIds: topFinding?.affectedNodeIds || [],
    suggestedPatch: fallbackReview.suggestedPatches?.[0] || null
  };
}

export async function startMockInterview({
  boardTitle,
  nodes,
  edges,
  analysis,
  level = "senior",
  aiClientOverride = null
}) {
  const env = getEnv();
  const aiClient = aiClientOverride || createGeminiClient(env.GEMINI_API_KEY);
  const validNodeIds = new Set(nodes.map((n) => n.id));
  const serializedGraph = serializeGraphForAI({
    boardTitle,
    nodes,
    edges,
    focusMode: "scalability",
    analysis
  });

  if (aiClient) {
    const systemInstruction = buildInterviewStartSystemInstruction();
    const userPrompt = buildSandboxedInterviewStartPrompt({ serializedGraph, level });
    const modelsToTry = [env.GEMINI_PRIMARY_MODEL, env.GEMINI_FALLBACK_MODEL];

    for (const model of modelsToTry) {
      try {
        const raw = await invokeGeminiJson({ aiClient, model, systemInstruction, userPrompt });
        const questions = Array.isArray(raw?.questions)
          ? raw.questions.slice(0, 3).map((q, idx) => ({
              id: String(q?.id || `q_${idx + 1}`),
              topic: String(q?.topic || "Scalability").slice(0, 48),
              difficulty: String(q?.difficulty || level).slice(0, 24),
              question: String(q?.question || "How would you scale this system 10x?").slice(0, 500),
              hint: String(q?.hint || "Discuss bottlenecks, caching, and failure modes.").slice(
                0,
                260
              ),
              targetNodeIds: Array.isArray(q?.targetNodeIds)
                ? q.targetNodeIds.map((x) => String(x)).filter((id) => validNodeIds.has(id))
                : []
            }))
          : [];
        if (questions.length > 0) {
          return {
            provider: normalizeProviderName(model),
            level,
            intro: String(
              raw?.intro || `Welcome to your ${level}-level deep dive on "${boardTitle}".`
            ).slice(0, 320),
            questions
          };
        }
      } catch (err) {
        logger.warn({ err: err.message, model }, "Gemini interview start failed; trying fallback");
      }
    }
  }

  // Deterministic Staff-level mock interview fallback grounded in real canvas nodes
  const firstDb = nodes.find((n) => n.data?.archType === NODE_TYPES.DATABASE);
  const firstServer = nodes.find((n) => n.data?.archType === NODE_TYPES.SERVER);
  const questions = [
    {
      id: "q_1",
      topic: "Failure Modes & Availability",
      difficulty: level,
      question: `Walk me through what happens if "${firstServer?.data?.label || "your primary backend tier"}" goes down during peak traffic. How do you guarantee zero-downtime failover?`,
      hint: "Mention health checks, stateless replicas, circuit breakers, and graceful degradation.",
      targetNodeIds: firstServer ? [firstServer.id] : []
    },
    {
      id: "q_2",
      topic: "Data Consistency & Caching",
      difficulty: level,
      question: `Traffic to "${firstDb?.data?.label || "your primary data store"}" suddenly jumps 20x. How do you prevent connection exhaustion and stale reads?`,
      hint: "Discuss read-through/write-through caching, TTL invalidation, and read replicas.",
      targetNodeIds: firstDb ? [firstDb.id] : []
    },
    {
      id: "q_3",
      topic: "Security & Abuse Prevention",
      difficulty: level,
      question: `How do you stop credential stuffing, DDoS bursts, and unauthorized tenant data access across "${boardTitle}"?`,
      hint: "Cover edge rate limiting, JWT rotation/revocation, RBAC checks, and payload caps.",
      targetNodeIds: []
    }
  ];

  return {
    provider: "static-fallback",
    level,
    intro: `Welcome to your ${level.toUpperCase()} System Design deep dive on "${boardTitle}". Defend your design choices below.`,
    questions
  };
}

export async function gradeMockInterviewAnswer({
  boardTitle,
  nodes,
  edges,
  analysis,
  question,
  answer,
  aiClientOverride = null
}) {
  const env = getEnv();
  const aiClient = aiClientOverride || createGeminiClient(env.GEMINI_API_KEY);
  const serializedGraph = serializeGraphForAI({
    boardTitle,
    nodes,
    edges,
    focusMode: "general",
    analysis
  });

  if (aiClient) {
    const systemInstruction = buildInterviewGradeSystemInstruction();
    const userPrompt = buildSandboxedInterviewGradePrompt({ serializedGraph, question, answer });
    const modelsToTry = [env.GEMINI_PRIMARY_MODEL, env.GEMINI_FALLBACK_MODEL];

    for (const model of modelsToTry) {
      try {
        const raw = await invokeGeminiJson({ aiClient, model, systemInstruction, userPrompt });
        const score = Math.max(0, Math.min(100, Math.round(Number(raw?.score ?? 70) || 70)));
        const validSignals = ["Strong Hire", "Hire", "Lean Hire", "Needs Work"];
        const signal = validSignals.includes(raw?.signal)
          ? raw.signal
          : score >= 85
            ? "Strong Hire"
            : score >= 70
              ? "Hire"
              : score >= 55
                ? "Lean Hire"
                : "Needs Work";
        return {
          provider: normalizeProviderName(model),
          score,
          signal,
          strengths: Array.isArray(raw?.strengths)
            ? raw.strengths.map((x) => String(x)).filter(Boolean).slice(0, 5)
            : ["Addressed the core architecture scenario."],
          gaps: Array.isArray(raw?.gaps)
            ? raw.gaps.map((x) => String(x)).filter(Boolean).slice(0, 5)
            : [],
          modelAnswer: String(
            raw?.modelAnswer ||
              "Quantify traffic targets, name concrete failure boundaries, and explain trade-offs between consistency and latency."
          ).slice(0, 1200)
        };
      } catch (err) {
        logger.warn({ err: err.message, model }, "Gemini interview grade failed; trying fallback");
      }
    }
  }

  // Deterministic fallback rubric
  const wordCount = answer.trim().split(/\s+/).length;
  const mentionsTradeoffs = /(cache|redis|replica|queue|rate limit|failover|sharding|latency|jwt|idempoten)/i.test(
    answer
  );
  const score = Math.min(92, 45 + Math.min(25, Math.floor(wordCount / 2)) + (mentionsTradeoffs ? 20 : 0));
  return {
    provider: "static-fallback",
    score,
    signal: score >= 85 ? "Strong Hire" : score >= 70 ? "Hire" : score >= 55 ? "Lean Hire" : "Needs Work",
    strengths: mentionsTradeoffs
      ? ["Referenced concrete distributed-systems mechanisms and failure trade-offs."]
      : ["Provided a direct response addressing the prompt."],
    gaps: mentionsTradeoffs
      ? ["Quantify SLO targets (p95 latency, RPO/RTO) to reach Staff-level bar."]
      : ["Include specific mechanisms like Redis TTL caching, multi-replica failover, and backpressure queues."],
    modelAnswer:
      "A strong answer quantifies peak RPS, introduces stateless horizontal replicas behind an L7 Load Balancer, isolates hot reads with Redis TTL caching, decouples spikes with an async queue, and defines clear RTO/RPO failover targets."
  };
}
