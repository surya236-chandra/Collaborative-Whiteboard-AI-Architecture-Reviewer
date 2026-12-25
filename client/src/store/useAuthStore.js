import { create } from "zustand";
import { api, bindAuthInterceptors } from "../services/api.js";

function readInitialTheme() {
  if (typeof window === "undefined") return "dark";
  const saved = window.localStorage.getItem("archboard_theme");
  return saved === "light" ? "light" : "dark";
}

function applyThemeToDom(theme) {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", theme);
  }
  if (typeof window !== "undefined") {
    window.localStorage.setItem("archboard_theme", theme);
  }
}

export const useAuthStore = create((set, get) => ({
  user: null,
  liveUsage: null,
  accessToken: null,
  isBootstrapping: true,
  isSubmitting: false,
  error: null,
  theme: readInitialTheme(),

  toggleTheme: () => {
    const next = get().theme === "dark" ? "light" : "dark";
    applyThemeToDom(next);
    set({ theme: next });
  },

  initTheme: () => {
    applyThemeToDom(get().theme);
  },

  setSession: (user, accessToken) => set({ user, accessToken, error: null }),
  clearSession: () => set({ user: null, liveUsage: null, accessToken: null }),

  bootstrapSession: async () => {
    applyThemeToDom(get().theme);
    try {
      const { data } = await api.post("/api/auth/refresh");
      set({ user: data.user, accessToken: data.accessToken, isBootstrapping: false });
      get().fetchMe();
    } catch {
      set({ user: null, liveUsage: null, accessToken: null, isBootstrapping: false });
    }
  },

  fetchMe: async () => {
    try {
      const { data } = await api.get("/api/auth/me");
      set({ user: data.user, liveUsage: data.liveUsage || null });
      return data;
    } catch {
      return null;
    }
  },

  register: async ({ name, email, password }) => {
    set({ isSubmitting: true, error: null });
    try {
      const { data } = await api.post("/api/auth/register", { name, email, password });
      set({ user: data.user, accessToken: data.accessToken, isSubmitting: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.error?.message || "Registration failed";
      set({ error: msg, isSubmitting: false });
      throw new Error(msg);
    }
  },

  login: async ({ email, password }) => {
    set({ isSubmitting: true, error: null });
    try {
      const { data } = await api.post("/api/auth/login", { email, password });
      set({ user: data.user, accessToken: data.accessToken, isSubmitting: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.error?.message || "Invalid email or password";
      set({ error: msg, isSubmitting: false });
      throw new Error(msg);
    }
  },

  requestEmailOtp: async (email) => {
    set({ isSubmitting: true, error: null });
    try {
      const { data } = await api.post("/api/auth/request-otp", { email });
      set({ isSubmitting: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.error?.message || "Could not send email OTP";
      set({ error: msg, isSubmitting: false });
      throw new Error(msg);
    }
  },

  verifyEmailOtp: async ({ email, code }) => {
    set({ isSubmitting: true, error: null });
    try {
      const { data } = await api.post("/api/auth/verify-otp", { email, code });
      set({ user: data.user, accessToken: data.accessToken, isSubmitting: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.error?.message || "Invalid verification code";
      set({ error: msg, isSubmitting: false });
      throw new Error(msg);
    }
  },

  verifyEmail: async ({ email, code }) => {
    const { data } = await api.post("/api/auth/verify-email", { email, code });
    set({ user: data.user });
    return data;
  },

  resendVerification: async () => {
    const { data } = await api.post("/api/auth/resend-verification");
    return data;
  },

  demoLogin: async () => {
    set({ isSubmitting: true, error: null });
    try {
      const { data } = await api.post("/api/auth/demo");
      set({ user: data.user, accessToken: data.accessToken, isSubmitting: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.error?.message || "Could not launch demo sandbox";
      set({ error: msg, isSubmitting: false });
      throw new Error(msg);
    }
  },

  logout: async () => {
    try {
      await api.post("/api/auth/logout");
    } catch {
      // ignore logout transport errors
    } finally {
      set({ user: null, liveUsage: null, accessToken: null });
    }
  },

  updateProfile: async (payload) => {
    const { data } = await api.patch("/api/auth/profile", payload);
    if (data.user?.preferredTheme) {
      applyThemeToDom(data.user.preferredTheme);
      set({ user: data.user, theme: data.user.preferredTheme });
    } else {
      set({ user: data.user });
    }
    return data;
  },

  changePassword: async ({ currentPassword, newPassword }) => {
    const { data } = await api.post("/api/auth/change-password", { currentPassword, newPassword });
    if (data.accessToken && data.user) {
      set({ user: data.user, accessToken: data.accessToken });
    }
    return data;
  },

  logoutAllDevices: async () => {
    try {
      await api.post("/api/auth/logout-all");
    } finally {
      set({ user: null, liveUsage: null, accessToken: null });
    }
  },

  deleteOwnAccount: async ({ confirmation, password }) => {
    await api.delete("/api/auth/account", { data: { confirmation, password } });
    set({ user: null, liveUsage: null, accessToken: null });
  }
}));

bindAuthInterceptors({
  getToken: () => useAuthStore.getState().accessToken,
  updateSession: (user, token) => useAuthStore.getState().setSession(user, token),
  clearSession: () => useAuthStore.getState().clearSession()
});
