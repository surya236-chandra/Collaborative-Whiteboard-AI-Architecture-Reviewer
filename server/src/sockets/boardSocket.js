import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { nanoid } from "nanoid";
import {
  CanvasDeltaSchema,
  CursorMoveSchema,
  JoinRoomSchema,
  LIMITS,
  RoomChatSchema,
  SelectionChangeSchema,
  ViewportSyncSchema,
  containsUnsafeMongoKeys,
  sortNodesZonesFirst
} from "@archboard/shared";
import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import { Board } from "../models/Board.js";
import { resolveBoardRole } from "../middleware/boardRbacMiddleware.js";
import { redisService } from "../services/redisService.js";
import { socketAuthMiddleware } from "./socketAuth.js";

function createSlidingWindowCounter(maxEvents, windowMs) {
  const timestamps = [];
  return function allow() {
    const now = Date.now();
    while (timestamps.length > 0 && now - timestamps[0] > windowMs) {
      timestamps.shift();
    }
    if (timestamps.length >= maxEvents) return false;
    timestamps.push(now);
    return true;
  };
}

function applyDeltaToRoomState(roomState, opType, payload) {
  let nodes = roomState.nodes;
  let edges = roomState.edges;

  switch (opType) {
    case "node-move": {
      const updates = Array.isArray(payload.moves)
        ? payload.moves
        : payload.id && payload.position
          ? [{ id: payload.id, position: payload.position }]
          : [];
      if (!updates.length) return false;
      const moveMap = new Map(updates.map((m) => [m.id, m.position]));
      nodes = nodes.map((n) =>
        moveMap.has(n.id) ? { ...n, position: { ...moveMap.get(n.id) } } : n
      );
      break;
    }

    case "node-upsert": {
      const node = payload.node;
      if (!node?.id) return false;
      const exists = nodes.some((n) => n.id === node.id);
      if (!exists && nodes.length >= LIMITS.MAX_NODES_PER_BOARD) return false;
      nodes = exists ? nodes.map((n) => (n.id === node.id ? { ...n, ...node } : n)) : [...nodes, node];
      nodes = sortNodesZonesFirst(nodes);
      break;
    }

    case "node-delete": {
      const ids = new Set(Array.isArray(payload.nodeIds) ? payload.nodeIds : []);
      if (!ids.size) return false;
      nodes = nodes.filter((n) => !ids.has(n.id));
      edges = edges.filter((e) => !ids.has(e.source) && !ids.has(e.target));
      break;
    }

    case "edge-upsert": {
      const edge = payload.edge;
      if (!edge?.id || !edge?.source || !edge?.target) return false;
      const exists = edges.some((e) => e.id === edge.id);
      if (!exists && edges.length >= LIMITS.MAX_EDGES_PER_BOARD) return false;
      edges = exists ? edges.map((e) => (e.id === edge.id ? { ...e, ...edge } : e)) : [...edges, edge];
      break;
    }

    case "edge-delete": {
      const ids = new Set(Array.isArray(payload.edgeIds) ? payload.edgeIds : []);
      if (!ids.size) return false;
      edges = edges.filter((e) => !ids.has(e.id));
      break;
    }

    case "batch-sync": {
      if (!Array.isArray(payload.nodes) || !Array.isArray(payload.edges)) return false;
      if (
        payload.nodes.length > LIMITS.MAX_NODES_PER_BOARD ||
        payload.edges.length > LIMITS.MAX_EDGES_PER_BOARD
      ) {
        return false;
      }
      nodes = sortNodesZonesFirst(payload.nodes);
      edges = payload.edges;
      break;
    }

    default:
      return false;
  }

  roomState.nodes = nodes;
  roomState.edges = edges;
  roomState.version += 1;
  roomState.dirty = true;
  return true;
}

export function attachSockets(httpServer, expressApp) {
  const env = getEnv();

  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || env.ALLOWED_ORIGINS.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true
    },
    maxHttpBufferSize: 120 * 1024 // ~120kb WebSocket frame guard
  });

  if (expressApp) {
    expressApp.set("io", io);
  }

  let redisPubSubActive = false;
  if (redisService.mode === "redis" && redisService.client) {
    try {
      const pubClient = redisService.client.duplicate();
      const subClient = redisService.client.duplicate();
      pubClient.on("error", (err) => logger.warn({ err: err.message }, "Socket Redis pub error"));
      subClient.on("error", (err) => logger.warn({ err: err.message }, "Socket Redis sub error"));
      Promise.all([pubClient.connect(), subClient.connect()])
        .then(() => {
          io.adapter(createAdapter(pubClient, subClient));
          redisPubSubActive = true;
          logger.info("Socket.io horizontal Redis Pub/Sub adapter attached");
        })
        .catch((err) => {
          logger.warn({ err: err.message }, "Socket.io Redis adapter fallback to single-node memory");
          pubClient.disconnect();
          subClient.disconnect();
        });
    } catch (err) {
      logger.warn({ err: err.message }, "Socket.io Redis adapter initialization skipped");
    }
  }

  io.use(socketAuthMiddleware);

  // roomId -> { boardId, nodes, edges, version, dirty, flushTimer, members: Map<socketId, memberInfo> }
  const rooms = new Map();

  async function flushRoomToDb(roomId) {
    const state = rooms.get(roomId);
    if (!state || !state.dirty) return;
    state.dirty = false;
    try {
      await Board.findByIdAndUpdate(state.boardId, {
        $set: {
          nodes: sortNodesZonesFirst(state.nodes),
          edges: state.edges,
          version: state.version,
          updatedAt: new Date()
        }
      });
    } catch (err) {
      logger.error({ err, roomId }, "Failed to flush debounced room state to MongoDB");
    }
  }

  function scheduleFlush(roomId) {
    const state = rooms.get(roomId);
    if (!state) return;
    if (state.flushTimer) clearTimeout(state.flushTimer);
    state.flushTimer = setTimeout(() => {
      state.flushTimer = null;
      flushRoomToDb(roomId);
    }, 2500);
  }

  function broadcastRoomUsers(roomId) {
    const state = rooms.get(roomId);
    if (!state) return;
    const users = Array.from(state.members.values()).map((m) => ({
      socketId: m.socketId,
      userId: m.userId,
      name: m.name,
      color: m.color,
      role: m.role,
      selectedNodeIds: m.selectedNodeIds || []
    }));
    io.to(roomId).emit("room-users", { users });
  }

  async function removeSocketFromRoom(socket, roomId) {
    const state = rooms.get(roomId);
    socket.leave(roomId);
    if (socket.data.roomRoles) {
      delete socket.data.roomRoles[roomId];
    }
    if (!state) return;

    state.members.delete(socket.id);
    if (state.members.size === 0) {
      if (state.flushTimer) {
        clearTimeout(state.flushTimer);
        state.flushTimer = null;
      }
      await flushRoomToDb(roomId);
      rooms.delete(roomId);
    } else {
      broadcastRoomUsers(roomId);
    }
  }

  io.on("connection", (socket) => {
    socket.data.roomRoles = {};

    const allowCursor = createSlidingWindowCounter(20, 1000);
    const allowDelta = createSlidingWindowCounter(30, 1000);
    const allowChat = createSlidingWindowCounter(5, 10000);
    const allowMeta = createSlidingWindowCounter(15, 1000);

    socket.on("join-room", async (rawPayload) => {
      try {
        if (containsUnsafeMongoKeys(rawPayload)) {
          socket.emit("room-error", { code: "VALIDATION_ERROR", message: "Invalid join payload" });
          return;
        }
        const parsed = JoinRoomSchema.safeParse(rawPayload);
        if (!parsed.success) {
          socket.emit("room-error", { code: "VALIDATION_ERROR", message: "Invalid roomId" });
          return;
        }

        const { roomId } = parsed.data;
        const board = await Board.findOne({ roomId }).lean();
        if (!board) {
          socket.emit("room-error", { code: "BOARD_NOT_FOUND", message: "Board not found" });
          return;
        }

        const user = socket.data.user;
        const role = resolveBoardRole(board, user.isGuest ? null : user.id);
        if (!role) {
          socket.emit("room-error", {
            code: user.isGuest ? "UNAUTHORIZED" : "FORBIDDEN",
            message: "You do not have permission to join this room"
          });
          return;
        }

        let state = rooms.get(roomId);
        if (!state) {
          state = {
            boardId: board._id,
            nodes: sortNodesZonesFirst(board.nodes || []),
            edges: board.edges || [],
            version: board.version || 1,
            dirty: false,
            flushTimer: null,
            members: new Map()
          };
          rooms.set(roomId, state);
        }

        socket.join(roomId);
        socket.data.roomRoles[roomId] = role;
        state.members.set(socket.id, {
          socketId: socket.id,
          userId: user.id,
          name: user.name,
          color: user.color,
          role,
          selectedNodeIds: []
        });

        socket.emit("room-state", {
          roomId,
          role,
          version: state.version,
          nodes: state.nodes,
          edges: state.edges,
          activeUsers: Array.from(state.members.values())
        });

        broadcastRoomUsers(roomId);
      } catch (err) {
        logger.error({ err }, "Error in join-room handler");
        socket.emit("room-error", { code: "INTERNAL_ERROR", message: "Could not join room" });
      }
    });

    socket.on("leave-room", async (rawPayload) => {
      const parsed = JoinRoomSchema.safeParse(rawPayload);
      if (parsed.success) {
        await removeSocketFromRoom(socket, parsed.data.roomId);
      }
    });

    socket.on("canvas-delta", (rawPayload) => {
      if (containsUnsafeMongoKeys(rawPayload)) {
        socket.emit("room-error", { code: "VALIDATION_ERROR", message: "Disallowed payload keys" });
        return;
      }
      const parsed = CanvasDeltaSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("room-error", { code: "VALIDATION_ERROR", message: "Malformed canvas delta" });
        return;
      }

      const { roomId, opType, payload } = parsed.data;
      const role = socket.data.roomRoles?.[roomId];
      if (role !== "owner" && role !== "editor") {
        socket.emit("room-error", {
          code: "FORBIDDEN",
          message: "Read-only viewers cannot modify the whiteboard"
        });
        return;
      }

      if (!allowDelta()) {
        socket.emit("room-error", {
          code: "RATE_LIMITED",
          message: "Canvas update rate limit exceeded"
        });
        return;
      }

      const state = rooms.get(roomId);
      if (!state) return;

      const applied = applyDeltaToRoomState(state, opType, payload);
      if (!applied) return;

      scheduleFlush(roomId);

      // Acknowledge authoritative version back to sender so debounced REST autosave never hits false 409 conflicts
      socket.emit("delta-ack", { roomId, version: state.version });

      // Broadcast authoritative delta to all peers in the room
      socket.to(roomId).emit("canvas-delta", {
        roomId,
        senderId: socket.data.user.id,
        senderSocketId: socket.id,
        version: state.version,
        opType,
        payload
      });
    });

    socket.on("cursor-move", (rawPayload) => {
      if (!allowCursor()) return; // silently drop excess high-frequency frames
      // Strip any untrusted identity fields before Zod validation (SEC-04 / TC-WS-02)
      const parsed = CursorMoveSchema.safeParse({
        roomId: rawPayload?.roomId,
        x: rawPayload?.x,
        y: rawPayload?.y
      });
      if (!parsed.success) return;

      const { roomId, x, y } = parsed.data;
      if (!socket.data.roomRoles?.[roomId]) return;

      // Always stamp verified server-side user identity (SEC-04 / TC-WS-02)
      socket.to(roomId).emit("cursor-move", {
        socketId: socket.id,
        userId: socket.data.user.id,
        name: socket.data.user.name,
        color: socket.data.user.color,
        x,
        y
      });
    });

    socket.on("selection-change", (rawPayload) => {
      if (!allowMeta()) return;
      const parsed = SelectionChangeSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const { roomId, selectedNodeIds } = parsed.data;
      if (!socket.data.roomRoles?.[roomId]) return;

      const state = rooms.get(roomId);
      const member = state?.members.get(socket.id);
      if (member) {
        member.selectedNodeIds = selectedNodeIds;
      }

      socket.to(roomId).emit("selection-change", {
        socketId: socket.id,
        userId: socket.data.user.id,
        name: socket.data.user.name,
        color: socket.data.user.color,
        selectedNodeIds
      });
    });

    socket.on("viewport-sync", (rawPayload) => {
      if (!allowMeta()) return;
      const parsed = ViewportSyncSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const { roomId, x, y, zoom } = parsed.data;
      if (!socket.data.roomRoles?.[roomId]) return;

      socket.to(roomId).emit("viewport-sync", {
        socketId: socket.id,
        userId: socket.data.user.id,
        x,
        y,
        zoom
      });
    });

    socket.on("room-chat", (rawPayload) => {
      const parsed = RoomChatSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("room-error", { code: "VALIDATION_ERROR", message: "Invalid chat message" });
        return;
      }

      const { roomId, message, pinnedNodeId } = parsed.data;
      if (!socket.data.roomRoles?.[roomId]) {
        socket.emit("room-error", { code: "FORBIDDEN", message: "Join room before chatting" });
        return;
      }

      if (!allowChat()) {
        socket.emit("room-error", {
          code: "RATE_LIMITED",
          message: "Too many chat messages — slow down"
        });
        return;
      }

      io.to(roomId).emit("room-chat", {
        id: `msg_${nanoid(10)}`,
        userId: socket.data.user.id,
        name: socket.data.user.name,
        color: socket.data.user.color,
        message,
        pinnedNodeId: pinnedNodeId || null,
        timestamp: new Date().toISOString()
      });
    });

    socket.on("disconnect", async () => {
      const joinedRooms = Object.keys(socket.data.roomRoles || {});
      for (const roomId of joinedRooms) {
        await removeSocketFromRoom(socket, roomId);
      }
    });
  });

  // Helper so REST snapshot restore can sync the in-memory room buffer too
  io.syncRoomBuffer = (roomId, { nodes, edges, version }) => {
    const state = rooms.get(roomId);
    if (state) {
      state.nodes = sortNodesZonesFirst(nodes);
      state.edges = edges;
      state.version = version;
      state.dirty = false;
    }
  };

  io.getRealtimeStats = () => ({
    activeRooms: rooms.size,
    activeSockets: io.engine?.clientsCount || 0,
    redisPubSubActive
  });

  return io;
}
