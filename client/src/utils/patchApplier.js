import { LIMITS, NODE_META, NODE_TYPES, sortNodesZonesFirst } from "@archboard/shared";

function uniqueId(prefix, existingSet) {
  let candidate;
  do {
    candidate = `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
  } while (existingSet.has(candidate));
  existingSet.add(candidate);
  return candidate;
}

export function applySuggestedPatch(nodes = [], edges = [], patch) {
  if (!patch || !Array.isArray(patch.operations)) {
    return { nodes, edges, addedNodeIds: [] };
  }

  let nextNodes = nodes.map((n) => ({ ...n, position: { ...n.position }, data: { ...n.data } }));
  let nextEdges = edges.map((e) => ({ ...e }));

  const existingNodeIds = new Set(nextNodes.map((n) => n.id));
  const existingEdgeIds = new Set(nextEdges.map((e) => e.id));
  const tempToRealId = new Map();
  const addedNodeIds = [];

  for (const op of patch.operations) {
    if (op.op === "addNode") {
      if (nextNodes.length >= LIMITS.MAX_NODES_PER_BOARD) continue;
      const realId = uniqueId("patch_n", existingNodeIds);
      tempToRealId.set(op.tempId, realId);
      addedNodeIds.push(realId);

      const anchor = op.nearNodeId ? nextNodes.find((n) => n.id === op.nearNodeId) : null;
      const meta = NODE_META[op.archType] || NODE_META.server;
      const position = anchor
        ? { x: anchor.position.x + 170, y: anchor.position.y - 70 }
        : { x: 260 + addedNodeIds.length * 60, y: 180 };

      nextNodes.push({
        id: realId,
        type: op.archType === NODE_TYPES.ZONE ? "cloudZone" : "archNode",
        position,
        data: {
          label: op.label || meta.label,
          archType: op.archType || NODE_TYPES.SERVER,
          tag: meta.defaultTag,
          notes: op.notes || ""
        }
      });
    } else if (op.op === "updateNode") {
      nextNodes = nextNodes.map((n) =>
        n.id === op.nodeId
          ? {
              ...n,
              data: {
                ...n.data,
                ...(op.label ? { label: op.label } : {}),
                ...(typeof op.notes === "string" ? { notes: op.notes } : {})
              }
            }
          : n
      );
    } else if (op.op === "removeEdge") {
      nextEdges = nextEdges.filter((e) => e.id !== op.edgeId);
    } else if (op.op === "addEdge") {
      if (nextEdges.length >= LIMITS.MAX_EDGES_PER_BOARD) continue;
      const source = tempToRealId.get(op.source) || op.source;
      const target = tempToRealId.get(op.target) || op.target;
      if (
        !existingNodeIds.has(source) ||
        !existingNodeIds.has(target) ||
        source === target
      ) {
        continue;
      }
      const duplicate = nextEdges.some((e) => e.source === source && e.target === target);
      if (duplicate) continue;

      nextEdges.push({
        id: uniqueId("patch_e", existingEdgeIds),
        source,
        target,
        type: "flowEdge",
        label: op.label || "",
        animated: true
      });
    }
  }

  // Strip any dangling edges just in case
  const finalNodeIds = new Set(nextNodes.map((n) => n.id));
  nextEdges = nextEdges.filter((e) => finalNodeIds.has(e.source) && finalNodeIds.has(e.target));

  return {
    nodes: sortNodesZonesFirst(nextNodes),
    edges: nextEdges,
    addedNodeIds
  };
}
