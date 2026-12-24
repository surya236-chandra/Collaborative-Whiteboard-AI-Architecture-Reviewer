import { create } from "zustand";
import { api } from "../services/api.js";

export const useAIStore = create((set, get) => ({
  sidebarOpen: false,
  focusMode: "general",
  customPrompt: "",
  isReviewing: false,
  activeReview: null,
  reviewHistory: [],
  scoreHistory: [],
  appliedPatchIds: [],
  error: "",

  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setFocusMode: (focusMode) => set({ focusMode }),
  setCustomPrompt: (customPrompt) => set({ customPrompt }),
  setActiveReview: (review) => set({ activeReview: review, error: "" }),
  markPatchApplied: (patchId) =>
    set((s) => ({
      appliedPatchIds: s.appliedPatchIds.includes(patchId)
        ? s.appliedPatchIds
        : [...s.appliedPatchIds, patchId]
    })),

  setRemoteReviewStarted: () => set({ isReviewing: true, error: "" }),
  setRemoteReviewCompleted: (review) =>
    set((s) => {
      const exists = s.reviewHistory.some((r) => r.id === review.id);
      const nextHistory = exists ? s.reviewHistory : [review, ...s.reviewHistory].slice(0, 25);
      const nextScores = exists
        ? s.scoreHistory
        : [...s.scoreHistory, { id: review.id, score: review.score, createdAt: review.createdAt }].slice(-25);
      return {
        isReviewing: false,
        activeReview: review,
        reviewHistory: nextHistory,
        scoreHistory: nextScores,
        sidebarOpen: true
      };
    }),

  fetchHistory: async (boardId) => {
    if (!boardId) return;
    try {
      const { data } = await api.get(`/api/ai/reviews/${boardId}`);
      const reviews = data.reviews || [];
      set({
        reviewHistory: reviews,
        scoreHistory: data.scoreHistory || [],
        activeReview: get().activeReview || reviews[0] || null
      });
    } catch {
      // Ignore history load failures silently on guest views
    }
  },

  runReview: async ({ boardId, roomId, nodes, edges }) => {
    const { focusMode, customPrompt } = get();
    set({ isReviewing: true, error: "", sidebarOpen: true, appliedPatchIds: [] });
    try {
      const { data } = await api.post("/api/ai/review", {
        boardId,
        roomId,
        nodes,
        edges,
        focusMode,
        customPrompt: customPrompt.trim()
      });
      const review = data.review;
      set((s) => {
        const exists = s.reviewHistory.some((r) => r.id === review.id);
        const nextHistory = exists ? s.reviewHistory : [review, ...s.reviewHistory].slice(0, 25);
        const nextScores = exists
          ? s.scoreHistory
          : [...s.scoreHistory, { id: review.id, score: review.score, createdAt: review.createdAt }].slice(-25);
        return {
          isReviewing: false,
          activeReview: review,
          reviewHistory: nextHistory,
          scoreHistory: nextScores
        };
      });
      return review;
    } catch (err) {
      const msg = err.response?.data?.error?.message || "AI review failed";
      set({ isReviewing: false, error: msg });
      return null;
    }
  },

  resetAI: () =>
    set({
      sidebarOpen: false,
      focusMode: "general",
      customPrompt: "",
      isReviewing: false,
      activeReview: null,
      reviewHistory: [],
      scoreHistory: [],
      appliedPatchIds: [],
      error: ""
    })
}));
