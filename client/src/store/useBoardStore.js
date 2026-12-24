import { create } from "zustand";
import { addEdge, applyEdgeChanges, applyNodeChanges } from "@xyflow/react";
import {
  LIMITS,
  NODE_META,
  NODE_TYPES,
  STARTER_TEMPLATES,
  analyzeGraph,
  sortNodesZonesFirst
} from "@archboard/shared";
import { api } from "../services/api.js";
import { emitCanvasDelta } from "../services/socket.js";

function cloneGraph(nodes, edges) {
  return {
    nodes: nodes.map((n) => ({
      ...n,
      position: { ...n.position },
      data: { ...n.data },
      ...(n.style ? { style: { ...n.style } } : {})
    })),
    edges: edges.map((e) => ({ ...e }))
  };
}

function makeId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function sanitizeNodeForServer(n) {
  const clean = {
    id: n.id,
    type: n.type === "cloudZone" || n.data?.archType === NODE_TYPES.ZONE ? "cloudZone" : "archNode",
    position: {
      x: Number.isFinite(n.position?.x) ? Math.round(n.position.x * 10) / 10 : 0,
      y: Number.isFinite(n.position?.y) ? Math.round(n.position.y * 10) / 10 : 0
    },
    data: {
      label: String(n.data?.label || "").slice(0, LIMITS.MAX_NODE_LABEL_LENGTH),
      archType: n.data?.archType || NODE_TYPES.SERVER,
      notes: String(n.data?.notes || "").slice(0, LIMITS.MAX_NODE_NOTES_LENGTH),
      tag: String(n.data?.tag || "").slice(0, 40)
    }
  };
  if (n.parentId) {
    clean.parentId = n.parentId;
    clean.extent = "parent";
  }
  const width = n.measured?.width || n.style?.width || n.width;
  const height = n.measured?.height || n.style?.height || n.height;
  if (clean.type === "cloudZone" && width && height) {
    clean.style = { width: Math.round(width), height: Math.round(height) };
  }
  return clean;
}

function sanitizeEdgeForServer(e) {
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle || null,
    targetHandle: e.targetHandle || null,
    type: "flowEdge",
    label: String(e.label || "").slice(0, LIMITS.MAX_EDGE_LABEL_LENGTH),
    animated: true
  };
}

export const useBoardStore = create((set, get) => ({
  board: null,
  nodes: [],
  edges: [],
  past: [],
  future: [],
  staticAnalysis: analyzeGraph([], []),
  highlightedNodeIds: [],
  highlightedEdgeIds: [],
  saveStatus: "saved", // saved | dirty | saving | conflict | error
  errorMessage: "",

  loadBoard: (boardData) => {
    const sorted = sortNodesZonesFirst(boardData.nodes || []);
    const edges = (boardData.edges || []).map((e) => ({ ...e, type: "flowEdge" }));
    set({
      board: boardData,
      nodes: sorted,
      edges,
      past: [],
      future: [],
      staticAnalysis: analyzeGraph(sorted, edges),
      highlightedNodeIds: [],
      highlightedEdgeIds: [],
      saveStatus: "saved",
      errorMessage: ""
    });
  },

  resetBoard: () =>
    set({
      board: null,
      nodes: [],
      edges: [],
      past: [],
      future: [],
      staticAnalysis: analyzeGraph([], []),
      highlightedNodeIds: [],
      highlightedEdgeIds: [],
      saveStatus: "saved",
      errorMessage: ""
    }),

  pushHistory: () => {
    const { nodes, edges, past } = get();
    const snapshot = cloneGraph(nodes, edges);
    const nextPast = [...past, snapshot].slice(-LIMITS.MAX_UNDO_HISTORY);
    set({ past: nextPast, future: [] });
  },

  undo: () => {
    const { past, future, nodes, edges, board } = get();
    if (!past.length) return;
    const previous = past[past.length - 1];
    const nextPast = past.slice(0, -1);
    const current = cloneGraph(nodes, edges);
    const nextFuture = [current, ...future].slice(0, LIMITS.MAX_UNDO_HISTORY);
    set({
      nodes: previous.nodes,
      edges: previous.edges,
      past: nextPast,
      future: nextFuture,
      staticAnalysis: analyzeGraph(previous.nodes, previous.edges),
      saveStatus: "dirty"
    });
    if (board?.roomId) {
      emitCanvasDelta(board.roomId, board.version || 1, "batch-sync", {
        nodes: previous.nodes.map(sanitizeNodeForServer),
        edges: previous.edges.map(sanitizeEdgeForServer)
      });
    }
  },

  redo: () => {
    const { past, future, nodes, edges, board } = get();
    if (!future.length) return;
    const next = future[0];
    const nextFuture = future.slice(1);
    const current = cloneGraph(nodes, edges);
    const nextPast = [...past, current].slice(-LIMITS.MAX_UNDO_HISTORY);
    set({
      nodes: next.nodes,
      edges: next.edges,
      past: nextPast,
      future: nextFuture,
      staticAnalysis: analyzeGraph(next.nodes, next.edges),
      saveStatus: "dirty"
    });
    if (board?.roomId) {
      emitCanvasDelta(board.roomId, board.version || 1, "batch-sync", {
        nodes: next.nodes.map(sanitizeNodeForServer),
        edges: next.edges.map(sanitizeEdgeForServer)
      });
    }
  },

  canEdit: () => {
    const role = get().board?.role;
    return role === "owner" || role === "editor";
  },

  setTitle: (title) => {
    if (!get().canEdit()) return;
    set((s) => ({
      board: s.board ? { ...s.board, title } : null,
      saveStatus: "dirty"
    }));
  },

  updateBoardMeta: (updatedBoard) => {
    set((s) => ({
      board: s.board ? { ...s.board, ...updatedBoard } : updatedBoard
    }));
  },

  onNodesChange: (changes) => {
    const canEdit = get().canEdit();
    const filtered = canEdit
      ? changes
      : changes.filter((c) => c.type === "select" || c.type === "dimensions");
    if (!filtered.length) return;

    const structural = filtered.some((c) => c.type === "remove");
    if (structural) get().pushHistory();

    const nextNodes = sortNodesZonesFirst(applyNodeChanges(filtered, get().nodes));
    const isMutating = filtered.some((c) => c.type !== "select" && c.type !== "dimensions");
    set((s) => ({
      nodes: nextNodes,
      staticAnalysis: isMutating ? analyzeGraph(nextNodes, s.edges) : s.staticAnalysis,
      saveStatus: isMutating ? "dirty" : s.saveStatus
    }));

    const board = get().board;
    if (canEdit && board?.roomId) {
      const removedIds = filtered.filter((c) => c.type === "remove").map((c) => c.id);
      if (removedIds.length) {
        emitCanvasDelta(board.roomId, board.version || 1, "node-delete", { nodeIds: removedIds });
      }
      const moves = filtered
        .filter((c) => c.type === "position" && c.position && !c.dragging)
        .map((c) => ({ id: c.id, position: c.position }));
      if (moves.length) {
        emitCanvasDelta(board.roomId, board.version || 1, "node-move", { moves });
      }
    }
  },

  onEdgesChange: (changes) => {
    const canEdit = get().canEdit();
    const filtered = canEdit ? changes : changes.filter((c) => c.type === "select");
    if (!filtered.length) return;

    const structural = filtered.some((c) => c.type === "remove");
    if (structural) get().pushHistory();

    const nextEdges = applyEdgeChanges(filtered, get().edges);
    const isMutating = filtered.some((c) => c.type !== "select");
    set((s) => ({
      edges: nextEdges,
      staticAnalysis: isMutating ? analyzeGraph(s.nodes, nextEdges) : s.staticAnalysis,
      saveStatus: isMutating ? "dirty" : s.saveStatus
    }));

    const board = get().board;
    if (canEdit && board?.roomId) {
      const removedIds = filtered.filter((c) => c.type === "remove").map((c) => c.id);
      if (removedIds.length) {
        emitCanvasDelta(board.roomId, board.version || 1, "edge-delete", { edgeIds: removedIds });
      }
    }
  },

  onConnect: (connection) => {
    if (!get().canEdit()) return;
    if (get().edges.length >= LIMITS.MAX_EDGES_PER_BOARD) return;
    get().pushHistory();
    const newEdge = {
      ...connection,
      id: makeId("e"),
      type: "flowEdge",
      label: "",
      animated: true
    };
    const nextEdges = addEdge(newEdge, get().edges);
    set((s) => ({
      edges: nextEdges,
      staticAnalysis: analyzeGraph(s.nodes, nextEdges),
      saveStatus: "dirty"
    }));
    const board = get().board;
    if (board?.roomId) {
      emitCanvasDelta(board.roomId, board.version || 1, "edge-upsert", {
        edge: sanitizeEdgeForServer(newEdge)
      });
    }
  },

  addNode: (archType, position) => {
    if (!get().canEdit()) return null;
    if (get().nodes.length >= LIMITS.MAX_NODES_PER_BOARD) return null;
    get().pushHistory();

    const meta = NODE_META[archType] || NODE_META.server;
    const isZone = archType === NODE_TYPES.ZONE;
    const offset = (get().nodes.length % 7) * 28;
    const newNode = {
      id: makeId(isZone ? "zone" : "n"),
      type: isZone ? "cloudZone" : "archNode",
      position: position || { x: 180 + offset, y: 140 + offset },
      ...(isZone ? { style: { width: 420, height: 280 } } : {}),
      data: {
        label: meta.label,
        archType,
        tag: meta.defaultTag,
        notes: ""
      }
    };

    const nextNodes = sortNodesZonesFirst([...get().nodes, newNode]);
    set((s) => ({
      nodes: nextNodes,
      staticAnalysis: analyzeGraph(nextNodes, s.edges),
      saveStatus: "dirty"
    }));
    const board = get().board;
    if (board?.roomId) {
      emitCanvasDelta(board.roomId, board.version || 1, "node-upsert", {
        node: sanitizeNodeForServer(newNode)
      });
    }
    return newNode;
  },

  updateNodeData: (nodeId, partialData) => {
    if (!get().canEdit()) return;
    get().pushHistory();
    let updatedNode = null;
    const nextNodes = get().nodes.map((n) => {
      if (n.id === nodeId) {
        updatedNode = { ...n, data: { ...n.data, ...partialData } };
        return updatedNode;
      }
      return n;
    });
    set((s) => ({
      nodes: nextNodes,
      staticAnalysis: analyzeGraph(nextNodes, s.edges),
      saveStatus: "dirty"
    }));
    const board = get().board;
    if (board?.roomId && updatedNode) {
      emitCanvasDelta(board.roomId, board.version || 1, "node-upsert", {
        node: sanitizeNodeForServer(updatedNode)
      });
    }
  },

  updateEdgeLabel: (edgeId, label) => {
    if (!get().canEdit()) return;
    get().pushHistory();
    let updatedEdge = null;
    const nextEdges = get().edges.map((e) => {
      if (e.id === edgeId) {
        updatedEdge = { ...e, label: String(label).slice(0, LIMITS.MAX_EDGE_LABEL_LENGTH) };
        return updatedEdge;
      }
      return e;
    });
    set((s) => ({
      edges: nextEdges,
      staticAnalysis: analyzeGraph(s.nodes, nextEdges),
      saveStatus: "dirty"
    }));
    const board = get().board;
    if (board?.roomId && updatedEdge) {
      emitCanvasDelta(board.roomId, board.version || 1, "edge-upsert", {
        edge: sanitizeEdgeForServer(updatedEdge)
      });
    }
  },

  duplicateSelected: () => {
    if (!get().canEdit()) return;
    const selected = get().nodes.filter((n) => n.selected);
    if (!selected.length) return;
    if (get().nodes.length + selected.length > LIMITS.MAX_NODES_PER_BOARD) return;

    get().pushHistory();
    const clones = selected.map((n) => ({
      ...n,
      id: makeId(n.type === "cloudZone" ? "zone" : "n"),
      selected: false,
      parentId: undefined,
      extent: undefined,
      position: { x: n.position.x + 36, y: n.position.y + 36 },
      data: { ...n.data }
    }));

    const nextNodes = sortNodesZonesFirst([...get().nodes, ...clones]);
    set((s) => ({
      nodes: nextNodes,
      staticAnalysis: analyzeGraph(nextNodes, s.edges),
      saveStatus: "dirty"
    }));
    const board = get().board;
    if (board?.roomId) {
      emitCanvasDelta(board.roomId, board.version || 1, "batch-sync", {
        nodes: nextNodes.map(sanitizeNodeForServer),
        edges: get().edges.map(sanitizeEdgeForServer)
      });
    }
  },

  deleteSelected: () => {
    if (!get().canEdit()) return;
    const selectedNodeIds = new Set(get().nodes.filter((n) => n.selected).map((n) => n.id));
    const selectedEdgeIds = new Set(get().edges.filter((e) => e.selected).map((e) => e.id));
    if (!selectedNodeIds.size && !selectedEdgeIds.size) return;

    get().pushHistory();
    const nextNodes = get().nodes.filter((n) => !selectedNodeIds.has(n.id));
    const nextEdges = get().edges.filter(
      (e) =>
        !selectedEdgeIds.has(e.id) &&
        !selectedNodeIds.has(e.source) &&
        !selectedNodeIds.has(e.target)
    );
    set({
      nodes: nextNodes,
      edges: nextEdges,
      staticAnalysis: analyzeGraph(nextNodes, nextEdges),
      saveStatus: "dirty"
    });
    const board = get().board;
    if (board?.roomId) {
      if (selectedNodeIds.size) {
        emitCanvasDelta(board.roomId, board.version || 1, "node-delete", {
          nodeIds: Array.from(selectedNodeIds)
        });
      }
      if (selectedEdgeIds.size) {
        emitCanvasDelta(board.roomId, board.version || 1, "edge-delete", {
          edgeIds: Array.from(selectedEdgeIds)
        });
      }
    }
  },

  setGraph: (nodes, edges) => {
    if (!get().canEdit()) return;
    get().pushHistory();
    const sorted = sortNodesZonesFirst(nodes);
    const normalizedEdges = edges.map((e) => ({ ...e, type: "flowEdge" }));
    set({
      nodes: sorted,
      edges: normalizedEdges,
      staticAnalysis: analyzeGraph(sorted, normalizedEdges),
      saveStatus: "dirty"
    });
    const board = get().board;
    if (board?.roomId) {
      emitCanvasDelta(board.roomId, board.version || 1, "batch-sync", {
        nodes: sorted.map(sanitizeNodeForServer),
        edges: normalizedEdges.map(sanitizeEdgeForServer)
      });
    }
  },

  applyRemoteDelta: ({ version, opType, payload }) => {
    let nodes = get().nodes;
    let edges = get().edges;

    switch (opType) {
      case "node-move": {
        const updates = Array.isArray(payload.moves)
          ? payload.moves
          : payload.id && payload.position
            ? [{ id: payload.id, position: payload.position }]
            : [];
        const map = new Map(updates.map((m) => [m.id, m.position]));
        nodes = nodes.map((n) => (map.has(n.id) ? { ...n, position: { ...map.get(n.id) } } : n));
        break;
      }
      case "node-upsert": {
        if (!payload?.node?.id) return;
        const exists = nodes.some((n) => n.id === payload.node.id);
        nodes = exists
          ? nodes.map((n) => (n.id === payload.node.id ? { ...n, ...payload.node } : n))
          : [...nodes, payload.node];
        nodes = sortNodesZonesFirst(nodes);
        break;
      }
      case "node-delete": {
        const ids = new Set(payload?.nodeIds || []);
        nodes = nodes.filter((n) => !ids.has(n.id));
        edges = edges.filter((e) => !ids.has(e.source) && !ids.has(e.target));
        break;
      }
      case "edge-upsert": {
        if (!payload?.edge?.id) return;
        const edge = { ...payload.edge, type: "flowEdge" };
        const exists = edges.some((e) => e.id === edge.id);
        edges = exists ? edges.map((e) => (e.id === edge.id ? edge : e)) : [...edges, edge];
        break;
      }
      case "edge-delete": {
        const ids = new Set(payload?.edgeIds || []);
        edges = edges.filter((e) => !ids.has(e.id));
        break;
      }
      case "batch-sync": {
        if (!Array.isArray(payload?.nodes) || !Array.isArray(payload?.edges)) return;
        nodes = sortNodesZonesFirst(payload.nodes);
        edges = payload.edges.map((e) => ({ ...e, type: "flowEdge" }));
        break;
      }
      default:
        return;
    }

    set((s) => ({
      nodes,
      edges,
      board: s.board && version ? { ...s.board, version } : s.board,
      staticAnalysis: analyzeGraph(nodes, edges),
      saveStatus: "saved"
    }));
  },

  applyBoardRestored: ({ version, nodes, edges }) => {
    const sorted = sortNodesZonesFirst(nodes || []);
    const normalizedEdges = (edges || []).map((e) => ({ ...e, type: "flowEdge" }));
    set((s) => ({
      nodes: sorted,
      edges: normalizedEdges,
      board: s.board ? { ...s.board, version } : s.board,
      staticAnalysis: analyzeGraph(sorted, normalizedEdges),
      saveStatus: "saved"
    }));
  },

  loadTemplate: (templateId) => {
    const tpl = STARTER_TEMPLATES[templateId];
    if (!tpl || !get().canEdit()) return;
    get().setGraph(tpl.nodes, tpl.edges);
  },

  setHighlights: (nodeIds = [], edgeIds = []) => {
    set({ highlightedNodeIds: nodeIds, highlightedEdgeIds: edgeIds });
  },

  saveBoard: async () => {
    const { board, nodes, edges, canEdit } = get();
    if (!board || !canEdit()) return;

    set({ saveStatus: "saving", errorMessage: "" });
    try {
      const payload = {
        title: board.title || "Untitled Architecture",
        nodes: sortNodesZonesFirst(nodes).map(sanitizeNodeForServer),
        edges: edges.map(sanitizeEdgeForServer),
        expectedVersion: board.version
      };
      const { data } = await api.put(`/api/boards/${board.roomId}`, payload);
      set((s) => ({
        board: data.board,
        saveStatus: s.saveStatus === "saving" ? "saved" : s.saveStatus
      }));
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.latestBoard) {
        const latest = err.response.data.latestBoard;
        const sorted = sortNodesZonesFirst(latest.nodes || []);
        set({
          board: latest,
          nodes: sorted,
          edges: latest.edges || [],
          staticAnalysis: analyzeGraph(sorted, latest.edges || []),
          saveStatus: "conflict",
          errorMessage: "Version conflict detected — synced latest server revision."
        });
      } else {
        set({
          saveStatus: "error",
          errorMessage: err.response?.data?.error?.message || "Save failed"
        });
      }
    }
  }
}));
