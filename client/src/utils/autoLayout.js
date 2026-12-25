import dagre from "@dagrejs/dagre";
import { NODE_TYPES, sortNodesZonesFirst } from "@archboard/shared";

const DEFAULT_NODE_WIDTH = 248;
const COMPACT_NODE_HEIGHT = 88;
const NOTES_NODE_HEIGHT = 128;

export function computeAutoLayout(nodes = [], edges = [], direction = "LR") {
  const isVertical = direction === "TB";
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: isVertical ? "TB" : "LR",
    nodesep: isVertical ? 110 : 92,
    ranksep: isVertical ? 140 : 180,
    edgesep: 44,
    marginx: 48,
    marginy: 48
  });

  const nonZones = nodes.filter((n) => (n.data?.archType || n.type) !== NODE_TYPES.ZONE);
  const zones = nodes.filter((n) => (n.data?.archType || n.type) === NODE_TYPES.ZONE);

  const dims = new Map();
  for (const node of nonZones) {
    const width = Math.max(DEFAULT_NODE_WIDTH, Math.round(node.measured?.width || DEFAULT_NODE_WIDTH));
    const fallbackH = node.data?.notes ? NOTES_NODE_HEIGHT : COMPACT_NODE_HEIGHT;
    const height = Math.max(fallbackH, Math.round(node.measured?.height || fallbackH));
    dims.set(node.id, { width, height });
    g.setNode(node.id, { width, height });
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
    const { width, height } = dims.get(node.id) || {
      width: DEFAULT_NODE_WIDTH,
      height: COMPACT_NODE_HEIGHT
    };
    // Detach from parent zones during global auto-layout to avoid relative offset drift
    const next = { ...node };
    delete next.parentId;
    delete next.extent;
    next.position = {
      x: Math.round((pos.x - width / 2) / 16) * 16,
      y: Math.round((pos.y - height / 2) / 16) * 16
    };
    return next;
  });

  return sortNodesZonesFirst([...zones, ...layoutedNonZones]);
}

export function normalizeEdgesForDirection(edges = [], direction = "LR") {
  const isVertical = direction === "TB";
  const srcHandle = isVertical ? "b" : "r";
  const tgtHandle = isVertical ? "t" : "l";
  return edges.map((e) => ({
    ...e,
    sourceHandle: srcHandle,
    targetHandle: tgtHandle
  }));
}
