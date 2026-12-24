import { io } from "socket.io-client";
import { API_BASE_URL } from "./api.js";

let socketInstance = null;
let lastCursorSent = 0;
let lastViewportSent = 0;

export function connectBoardSocket(accessToken) {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  socketInstance = io(API_BASE_URL, {
    auth: accessToken ? { token: accessToken } : {},
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000
  });

  return socketInstance;
}

export function getBoardSocket() {
  return socketInstance;
}

export function disconnectBoardSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export function emitCanvasDelta(roomId, baseVersion, opType, payload) {
  if (!socketInstance?.connected || !roomId) return;
  socketInstance.emit("canvas-delta", { roomId, baseVersion, opType, payload });
}

export function emitCursorMove(roomId, x, y) {
  if (!socketInstance?.connected || !roomId) return;
  const now = Date.now();
  if (now - lastCursorSent < 55) return; // <= ~18 Hz throttle
  lastCursorSent = now;
  socketInstance.emit("cursor-move", { roomId, x: Math.round(x), y: Math.round(y) });
}

export function emitSelectionChange(roomId, selectedNodeIds) {
  if (!socketInstance?.connected || !roomId) return;
  socketInstance.emit("selection-change", { roomId, selectedNodeIds });
}

export function emitViewportSync(roomId, { x, y, zoom }) {
  if (!socketInstance?.connected || !roomId) return;
  const now = Date.now();
  if (now - lastViewportSent < 85) return;
  lastViewportSent = now;
  socketInstance.emit("viewport-sync", {
    roomId,
    x: Math.round(x),
    y: Math.round(y),
    zoom: Math.round(zoom * 100) / 100
  });
}

export function emitRoomChat(roomId, message, pinnedNodeId = null) {
  if (!socketInstance?.connected || !roomId) return;
  socketInstance.emit("room-chat", { roomId, message, pinnedNodeId });
}
