import { create } from "zustand";

// Isolated collaboration store (PIT-02): high-frequency cursor & presence updates never re-render React Flow nodes
export const useCollabStore = create((set) => ({
  connectionStatus: "offline", // connected | reconnecting | offline
  activeUsers: [],
  cursors: {}, // socketId -> { socketId, userId, name, color, x, y, updatedAt }
  peerSelections: {}, // nodeId -> { socketId, userId, name, color }
  followUserId: null,
  chatMessages: [],
  unreadChatCount: 0,
  chatOpen: false,

  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),

  setActiveUsers: (users = []) =>
    set((s) => {
      const liveSocketIds = new Set(users.map((u) => u.socketId));
      const nextCursors = {};
      for (const [sid, cur] of Object.entries(s.cursors)) {
        if (liveSocketIds.has(sid)) nextCursors[sid] = cur;
      }

      const nextSelections = {};
      for (const [nid, sel] of Object.entries(s.peerSelections)) {
        if (liveSocketIds.has(sel.socketId)) nextSelections[nid] = sel;
      }

      const followStillHere =
        s.followUserId && users.some((u) => u.userId === s.followUserId);

      return {
        activeUsers: users,
        cursors: nextCursors,
        peerSelections: nextSelections,
        followUserId: followStillHere ? s.followUserId : null
      };
    }),

  updateCursor: (cursor) =>
    set((s) => ({
      cursors: {
        ...s.cursors,
        [cursor.socketId]: { ...cursor, updatedAt: Date.now() }
      }
    })),

  updatePeerSelection: ({ socketId, userId, name, color, selectedNodeIds = [] }) =>
    set((s) => {
      const next = {};
      for (const [nid, info] of Object.entries(s.peerSelections)) {
        if (info.socketId !== socketId) next[nid] = info;
      }
      for (const nid of selectedNodeIds) {
        next[nid] = { socketId, userId, name, color };
      }
      return { peerSelections: next };
    }),

  toggleFollowUser: (userId) =>
    set((s) => ({
      followUserId: s.followUserId === userId ? null : userId
    })),

  clearFollow: () => set({ followUserId: null }),

  addChatMessage: (msg) =>
    set((s) => ({
      chatMessages: [...s.chatMessages, msg].slice(-80),
      unreadChatCount: s.chatOpen ? 0 : s.unreadChatCount + 1
    })),

  setChatOpen: (chatOpen) =>
    set((s) => ({
      chatOpen,
      unreadChatCount: chatOpen ? 0 : s.unreadChatCount
    })),

  resetCollab: () =>
    set({
      connectionStatus: "offline",
      activeUsers: [],
      cursors: {},
      peerSelections: {},
      followUserId: null,
      chatMessages: [],
      unreadChatCount: 0,
      chatOpen: false
    })
}));
