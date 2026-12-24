import { NODE_TYPES } from "./constants.js";

/**
 * Deterministic Chaos Engineering / Failure Blast-Radius Analyzer.
 * Simulates killing a single architecture node and measures downstream cascade outage
 * vs redundant failover paths — 100% client-side, 0 AI quota cost.
 */
export function analyzeChaosFailure({ nodes = [], edges = [], killedNodeId }) {
  const archNodes = nodes.filter(
    (n) => n.data?.archType !== NODE_TYPES.ZONE && n.data?.archType !== NODE_TYPES.NOTE
  );
  const target = archNodes.find((n) => n.id === killedNodeId);
  if (!target) {
    return null;
  }

  const incoming = new Map(archNodes.map((n) => [n.id, 0]));
  for (const e of edges) {
    if (incoming.has(e.target) && e.source !== e.target) {
      incoming.set(e.target, (incoming.get(e.target) || 0) + 1);
    }
  }

  const clients = archNodes.filter((n) => n.data?.archType === NODE_TYPES.CLIENT);
  const roots = clients.length
    ? clients
    : archNodes.filter((n) => (incoming.get(n.id) || 0) === 0);
  const entryIds = (roots.length ? roots : [archNodes[0]]).map((n) => n.id);

  function computeReachable(excludedId = null) {
    const adj = new Map();
    for (const n of archNodes) {
      if (n.id !== excludedId) adj.set(n.id, []);
    }
    for (const e of edges) {
      if (e.source !== excludedId && e.target !== excludedId && adj.has(e.source) && adj.has(e.target)) {
        adj.get(e.source).push(e.target);
      }
    }

    const start = entryIds.filter((id) => id !== excludedId);
    const visited = new Set(start);
    const queue = [...start];
    while (queue.length > 0) {
      const curr = queue.shift();
      for (const nxt of adj.get(curr) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    return visited;
  }

  const baselineReachable = computeReachable(null);
  const survivingReachable = computeReachable(killedNodeId);

  const impactedNodeIds = [];
  for (const id of baselineReachable) {
    if (id !== killedNodeId && !survivingReachable.has(id)) {
      impactedNodeIds.push(id);
    }
  }

  // Also check if killing a downstream DB/Auth dependency breaks direct callers when no sibling exists
  const killedType = target.data?.archType || NODE_TYPES.SERVER;
  const redundantSiblingExists = archNodes.some(
    (n) => n.id !== killedNodeId && n.data?.archType === killedType && survivingReachable.has(n.id)
  );

  const impactedSet = new Set([killedNodeId, ...impactedNodeIds]);
  const impactedEdgeIds = edges
    .filter((e) => impactedSet.has(e.source) || impactedSet.has(e.target))
    .map((e) => e.id);

  const healthyNodeIds = archNodes
    .filter((n) => !impactedSet.has(n.id) && survivingReachable.has(n.id))
    .map((n) => n.id);

  const denominator = Math.max(1, baselineReachable.size);
  const outagePct = Math.min(100, Math.round(((1 + impactedNodeIds.length) / denominator) * 100));

  let verdict;
  if (impactedNodeIds.length === 0 && redundantSiblingExists) {
    verdict = `RESILIENT FAILOVER: Killing "${target.data?.label || killedNodeId}" affected 0 downstream tiers — redundant ${killedType.replace(/_/g, " ")} kept traffic flowing.`;
  } else if (impactedNodeIds.length === 0) {
    verdict = `CONTAINED FAILURE: "${target.data?.label || killedNodeId}" is a leaf or isolated tier; ${outagePct}% component loss with 0 downstream cascade.`;
  } else {
    verdict = `BLAST RADIUS ALERT (${outagePct}% OUTAGE): Killing "${target.data?.label || killedNodeId}" severed reachability to ${impactedNodeIds.length} downstream component(s). Add redundancy or failover routing.`;
  }

  return {
    killedNodeId,
    killedLabel: target.data?.label || killedNodeId,
    impactedNodeIds,
    impactedEdgeIds,
    healthyNodeIds,
    outagePct,
    redundantPathDetected: redundantSiblingExists && impactedNodeIds.length === 0,
    verdict
  };
}

/**
 * Computes a clean structural diff between a saved snapshot (base) and the active canvas (current).
 */
export function diffArchitectureGraphs({
  baseNodes = [],
  baseEdges = [],
  currentNodes = [],
  currentEdges = []
}) {
  const baseNodeMap = new Map(baseNodes.map((n) => [n.id, n]));
  const currNodeMap = new Map(currentNodes.map((n) => [n.id, n]));

  const addedNodes = [];
  const removedNodes = [];
  const modifiedNodes = [];

  for (const n of currentNodes) {
    const prev = baseNodeMap.get(n.id);
    if (!prev) {
      addedNodes.push({ id: n.id, label: n.data?.label || n.id, archType: n.data?.archType || "server" });
    } else if (
      (prev.data?.label || "") !== (n.data?.label || "") ||
      (prev.data?.archType || "") !== (n.data?.archType || "") ||
      (prev.data?.tag || "") !== (n.data?.tag || "") ||
      (prev.data?.notes || "") !== (n.data?.notes || "")
    ) {
      modifiedNodes.push({
        id: n.id,
        fromLabel: prev.data?.label || prev.id,
        toLabel: n.data?.label || n.id
      });
    }
  }

  for (const n of baseNodes) {
    if (!currNodeMap.has(n.id)) {
      removedNodes.push({ id: n.id, label: n.data?.label || n.id, archType: n.data?.archType || "server" });
    }
  }

  const edgeSig = (e) => `${e.source}->${e.target}::${e.label || ""}`;
  const baseEdgeSet = new Set(baseEdges.map(edgeSig));
  const currEdgeSet = new Set(currentEdges.map(edgeSig));

  const addedEdges = currentEdges.filter((e) => !baseEdgeSet.has(edgeSig(e))).map((e) => e.id);
  const removedEdges = baseEdges.filter((e) => !currEdgeSet.has(edgeSig(e))).map((e) => e.id);

  return {
    addedNodes,
    removedNodes,
    modifiedNodes,
    addedEdges,
    removedEdges,
    hasChanges:
      addedNodes.length > 0 ||
      removedNodes.length > 0 ||
      modifiedNodes.length > 0 ||
      addedEdges.length > 0 ||
      removedEdges.length > 0
  };
}
