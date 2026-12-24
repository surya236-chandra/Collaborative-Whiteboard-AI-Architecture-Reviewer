import { NODE_TYPES } from "./constants.js";

function getArchType(node) {
  return node?.data?.archType || node?.type || NODE_TYPES.SERVER;
}

export function sortNodesZonesFirst(nodes = []) {
  return [...nodes].sort((a, b) => {
    const aIsZone = getArchType(a) === NODE_TYPES.ZONE ? 0 : 1;
    const bIsZone = getArchType(b) === NODE_TYPES.ZONE ? 0 : 1;
    return aIsZone - bIsZone;
  });
}

function detectDirectedCycles(runtimeNodeIds, adj) {
  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;
  const color = new Map();
  for (const id of runtimeNodeIds) color.set(id, WHITE);

  const cycleNodes = new Set();
  const stack = [];

  function dfs(u) {
    color.set(u, GRAY);
    stack.push(u);

    for (const v of adj.get(u) || []) {
      if (!color.has(v)) continue;
      if (color.get(v) === GRAY) {
        const idx = stack.indexOf(v);
        if (idx !== -1) {
          for (let i = idx; i < stack.length; i++) {
            cycleNodes.add(stack[i]);
          }
        }
      } else if (color.get(v) === WHITE) {
        dfs(v);
      }
    }

    stack.pop();
    color.set(u, BLACK);
  }

  for (const id of runtimeNodeIds) {
    if (color.get(id) === WHITE) {
      dfs(id);
    }
  }

  return Array.from(cycleNodes);
}

function findLongSyncChains(nodeMap, adj) {
  const syncTypes = new Set([NODE_TYPES.SERVER, NODE_TYPES.API_GATEWAY, NODE_TYPES.EXTERNAL_API]);
  const longPathNodes = new Set();

  function dfs(current, path) {
    if (path.length >= 4) {
      path.forEach((id) => longPathNodes.add(id));
      return;
    }
    for (const next of adj.get(current) || []) {
      if (path.includes(next)) continue;
      const nextNode = nodeMap.get(next);
      if (!nextNode) continue;
      const t = getArchType(nextNode);
      if (t === NODE_TYPES.QUEUE) continue;
      if (syncTypes.has(t)) {
        dfs(next, [...path, next]);
      }
    }
  }

  for (const [id, node] of nodeMap.entries()) {
    if (syncTypes.has(getArchType(node))) {
      dfs(id, [id]);
    }
  }

  return Array.from(longPathNodes);
}

export function analyzeGraph(nodes = [], edges = []) {
  const nodeMap = new Map();
  for (const node of nodes) {
    nodeMap.set(node.id, node);
  }

  const runtimeNodes = nodes.filter((n) => {
    const t = getArchType(n);
    return t !== NODE_TYPES.NOTE && t !== NODE_TYPES.ZONE;
  });

  const validEdges = edges.filter((e) => nodeMap.has(e.source) && nodeMap.has(e.target));

  const adj = new Map();
  const inDegree = new Map();
  const outDegree = new Map();
  const incomingEdges = new Map();

  for (const n of runtimeNodes) {
    adj.set(n.id, []);
    inDegree.set(n.id, 0);
    outDegree.set(n.id, 0);
    incomingEdges.set(n.id, []);
  }

  for (const e of validEdges) {
    if (adj.has(e.source) && adj.has(e.target)) {
      adj.get(e.source).push(e.target);
      outDegree.set(e.source, (outDegree.get(e.source) || 0) + 1);
      inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
      incomingEdges.get(e.target).push(e);
    }
  }

  const findings = [];
  const hasLoadBalancer = runtimeNodes.some((n) => getArchType(n) === NODE_TYPES.LOAD_BALANCER);
  const hasApiGateway = runtimeNodes.some((n) => getArchType(n) === NODE_TYPES.API_GATEWAY);
  const hasCache = runtimeNodes.some((n) => getArchType(n) === NODE_TYPES.CACHE);
  const hasQueue = runtimeNodes.some((n) => getArchType(n) === NODE_TYPES.QUEUE);

  // RULE-01: Direct Client -> Database connection
  for (const e of validEdges) {
    const src = nodeMap.get(e.source);
    const dst = nodeMap.get(e.target);
    if (getArchType(src) === NODE_TYPES.CLIENT && getArchType(dst) === NODE_TYPES.DATABASE) {
      findings.push({
        ruleId: "RULE-01",
        severity: "high",
        category: "security",
        title: "Direct Client-to-Database Exposure",
        description: `Client "${src.data?.label || src.id}" connects directly to database "${dst.data?.label || dst.id}" without an API or auth boundary.`,
        recommendation: "Route client traffic through an API Gateway or Backend Server enforcing authentication and input validation.",
        affectedNodeIds: [src.id, dst.id],
        affectedEdgeIds: [e.id]
      });
    }
  }

  // RULE-02: Single Point of Failure at Server without Load Balancer
  const servers = runtimeNodes.filter((n) => getArchType(n) === NODE_TYPES.SERVER);
  const connectedServers = servers.filter((s) => (incomingEdges.get(s.id) || []).length > 0);
  if (connectedServers.length > 0 && !hasLoadBalancer) {
    for (const srv of connectedServers) {
      const inc = incomingEdges.get(srv.id) || [];
      const hasClientDirect = inc.some((e) => getArchType(nodeMap.get(e.source)) === NODE_TYPES.CLIENT);
      if (inc.length >= 3 || (connectedServers.length === 1 && hasClientDirect)) {
        findings.push({
          ruleId: "RULE-02",
          severity: "high",
          category: "scalability",
          title: "Single Point of Failure at Compute Tier",
          description: `Server "${srv.data?.label || srv.id}" handles direct/high fan-in traffic with no upstream Load Balancer.`,
          recommendation: "Place a Load Balancer in front of horizontally scaled service replicas for failover and zero-downtime deploys.",
          affectedNodeIds: [srv.id],
          affectedEdgeIds: inc.map((e) => e.id)
        });
      }
    }
  }

  // RULE-03: Client directly connected to >= 2 servers without API Gateway
  if (!hasApiGateway) {
    const clients = runtimeNodes.filter((n) => getArchType(n) === NODE_TYPES.CLIENT);
    for (const cli of clients) {
      const directServerEdges = validEdges.filter(
        (e) => e.source === cli.id && getArchType(nodeMap.get(e.target)) === NODE_TYPES.SERVER
      );
      const uniqueTargets = [...new Set(directServerEdges.map((e) => e.target))];
      if (uniqueTargets.length >= 2) {
        findings.push({
          ruleId: "RULE-03",
          severity: "medium",
          category: "security",
          title: "Multiple Services Exposed Without API Gateway",
          description: `Client "${cli.data?.label || cli.id}" calls ${uniqueTargets.length} backend services directly without a unified API Gateway.`,
          recommendation: "Introduce an API Gateway to centralize JWT verification, rate limiting, CORS, and routing.",
          affectedNodeIds: [cli.id, ...uniqueTargets],
          affectedEdgeIds: directServerEdges.map((e) => e.id)
        });
      }
    }
  }

  // RULE-04: High fan-in Database without Cache Layer
  if (!hasCache) {
    const dbs = runtimeNodes.filter((n) => getArchType(n) === NODE_TYPES.DATABASE);
    for (const db of dbs) {
      const inc = incomingEdges.get(db.id) || [];
      if (inc.length >= 2) {
        findings.push({
          ruleId: "RULE-04",
          severity: "medium",
          category: "performance",
          title: "High Database Fan-In Without Cache Layer",
          description: `Database "${db.data?.label || db.id}" receives connections from ${inc.length} upstream components with no caching tier.`,
          recommendation: "Add an in-memory cache (e.g., Redis) for hot read paths to reduce database latency and connection saturation.",
          affectedNodeIds: [db.id],
          affectedEdgeIds: inc.map((e) => e.id)
        });
      }
    }
  }

  // RULE-05: Long Synchronous Service Chain (>= 4 hops) without Queue
  const longChainNodeIds = findLongSyncChains(nodeMap, adj);
  if (longChainNodeIds.length >= 4) {
    findings.push({
      ruleId: "RULE-05",
      severity: "medium",
      category: "reliability",
      title: "Deep Synchronous Call Chain Without Async Queue",
      description: "Detected a synchronous call chain spanning 4+ services, increasing tail latency and cascading failure risk.",
      recommendation: "Decouple non-critical downstream work using a Message Queue (e.g., Kafka, RabbitMQ, or SQS).",
      affectedNodeIds: longChainNodeIds,
      affectedEdgeIds: []
    });
  }

  // RULE-06: Circular Dependency Detection
  const cycleNodeIds = detectDirectedCycles(
    runtimeNodes.map((n) => n.id),
    adj
  );
  if (cycleNodeIds.length > 0) {
    findings.push({
      ruleId: "RULE-06",
      severity: "high",
      category: "maintainability",
      title: "Circular Dependency Detected",
      description: `Detected a directed dependency cycle involving ${cycleNodeIds.length} components, risking deadlocks and tight coupling.`,
      recommendation: "Break the cycle with event-driven messaging via a Message Queue or extract a shared domain service.",
      affectedNodeIds: cycleNodeIds,
      affectedEdgeIds: []
    });
  }

  // RULE-07: Orphan / Disconnected Architecture Nodes
  const orphanNodeIds =
    runtimeNodes.length > 1
      ? runtimeNodes
          .filter((n) => (inDegree.get(n.id) || 0) === 0 && (outDegree.get(n.id) || 0) === 0)
          .map((n) => n.id)
      : [];

  if (orphanNodeIds.length > 0) {
    findings.push({
      ruleId: "RULE-07",
      severity: "low",
      category: "maintainability",
      title: "Disconnected / Orphan Components",
      description: `${orphanNodeIds.length} architecture node(s) have no incoming or outgoing connections.`,
      recommendation: "Connect orphan nodes into the data flow or remove unused components from the blueprint.",
      affectedNodeIds: orphanNodeIds,
      affectedEdgeIds: []
    });
  }

  // RULE-08: Empty or Unlabeled Nodes
  const unlabeledIds = nodes
    .filter((n) => {
      const label = (n.data?.label || "").trim();
      return !label || label.toLowerCase() === "new node";
    })
    .map((n) => n.id);

  if (unlabeledIds.length > 0) {
    findings.push({
      ruleId: "RULE-08",
      severity: "low",
      category: "maintainability",
      title: "Unlabeled Architecture Nodes",
      description: `${unlabeledIds.length} node(s) are missing descriptive labels.`,
      recommendation: "Double-click each node to specify its concrete technology and responsibility.",
      affectedNodeIds: unlabeledIds,
      affectedEdgeIds: []
    });
  }

  const highCount = findings.filter((f) => f.severity === "high").length;
  const mediumCount = findings.filter((f) => f.severity === "medium").length;
  const lowCount = findings.filter((f) => f.severity === "low").length;
  const hasDirectClientDb = findings.some((f) => f.ruleId === "RULE-01");

  let deterministicScore = Math.max(20, 100 - highCount * 18 - mediumCount * 10 - lowCount * 4);
  if (hasDirectClientDb) {
    deterministicScore = Math.min(deterministicScore, 65);
  }

  return {
    metrics: {
      nodeCount: runtimeNodes.length,
      totalNodeCount: nodes.length,
      edgeCount: validEdges.length,
      hasLoadBalancer,
      hasApiGateway,
      hasCache,
      hasQueue,
      cyclesDetected: cycleNodeIds.length > 0 ? 1 : 0,
      orphanNodeIds,
      hasDirectClientDb
    },
    findings,
    deterministicScore
  };
}

export function canonicalizeGraphForHash({ nodes = [], edges = [], focusMode = "general", customPrompt = "" }) {
  const canonicalNodes = [...nodes]
    .map((n) => ({
      id: n.id,
      archType: getArchType(n),
      label: (n.data?.label || "").trim(),
      notes: (n.data?.notes || "").trim(),
      parentId: n.parentId || null
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const canonicalEdges = [...edges]
    .map((e) => ({
      source: e.source,
      target: e.target,
      label: (e.label || "").trim()
    }))
    .sort((a, b) =>
      `${a.source}->${a.target}:${a.label}`.localeCompare(`${b.source}->${b.target}:${b.label}`)
    );

  return JSON.stringify({
    focusMode,
    customPrompt: (customPrompt || "").trim(),
    nodes: canonicalNodes,
    edges: canonicalEdges
  });
}

export function serializeGraphForAI({ boardTitle = "Untitled Architecture", nodes = [], edges = [], focusMode = "general", analysis }) {
  const computed = analysis || analyzeGraph(nodes, edges);
  return {
    boardTitle: String(boardTitle).trim(),
    focusMode,
    metrics: computed.metrics,
    staticFindings: computed.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      title: f.title,
      affectedNodeIds: f.affectedNodeIds,
      affectedEdgeIds: f.affectedEdgeIds
    })),
    nodes: nodes.map((n) => ({
      id: n.id,
      type: getArchType(n),
      label: (n.data?.label || "").trim(),
      notes: (n.data?.notes || "").trim(),
      ...(n.parentId ? { parentZoneId: n.parentId } : {})
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: (e.label || "").trim()
    }))
  };
}
