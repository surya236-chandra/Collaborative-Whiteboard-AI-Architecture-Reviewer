import dagre from "@dagrejs/dagre";
import { NODE_TYPES, sortNodesZonesFirst } from "@archboard/shared";

const NODE_WIDTH = 220;
const NODE_HEIGHT = 82;

export function computeAutoLayout(nodes = [], edges = [], direction = "LR") {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: direction === "TB" ? "TB" : "LR",
    nodesep: 56,
    ranksep: 96,
    marginx: 40,
    marginy: 40
  });

  const nonZones = nodes.filter((n) => (n.data?.archType || n.type) !== NODE_TYPES.ZONE);
  const zones = nodes.filter((n) => (n.data?.archType || n.type) === NODE_TYPES.ZONE);

  for (const node of nonZones) {
    g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }

  const nonZoneIds = new Set(nonZones.map((n) => n.id));
  for (const edge of edges) {
    if (nonZoneIds.has(edge.source) && nonZoneIds.has(edge.target)) {
      g.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(g);

  const layoutedNonZones = nonZones.map((node) => {
    const pos = g.node(node.id);
    if (!pos) return node;
    // Detach from parent zones during global auto-layout to avoid relative offset drift
    const next = { ...node };
    delete next.parentId;
    delete next.extent;
    next.position = {
      x: Math.round(pos.x - NODE_WIDTH / 2),
      y: Math.round(pos.y - NODE_HEIGHT / 2)
    };
    return next;
  });

  return sortNodesZonesFirst([...zones, ...layoutedNonZones]);
}
