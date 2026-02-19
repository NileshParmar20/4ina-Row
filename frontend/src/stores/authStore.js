import { create } from "zustand";
import api from "../services/api";

const useAuthStore = create((set, get) => ({
  user:  JSON.parse(localStorage.getItem("4inrow_user") || "null"),
  token: localStorage.getItem("4inrow_token") || null,

  login: async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("4inrow_token", data.token);
    localStorage.setItem("4inrow_user",  JSON.stringify(data.user));
    set({ user: data.user, token: data.token });
    return data;
  },

  register: async (username, email, password) => {
    const { data } = await api.post("/auth/register", { username, email, password });
    localStorage.setItem("4inrow_token", data.token);
    localStorage.setItem("4inrow_user",  JSON.stringify(data.user));
    set({ user: data.user, token: data.token });
    return data;
  },

  // ── Refresh stats from server after each game ─────
  refreshUser: async () => {
    try {
      const { data } = await api.get("/auth/me");
      const updated = { ...get().user, ...data };
      localStorage.setItem("4inrow_user", JSON.stringify(updated));
      set({ user: updated });
    } catch {
      // silent — stale data is fine, next login will fix it
    }
  },

  logout: () => {
    localStorage.removeItem("4inrow_token");
    localStorage.removeItem("4inrow_user");
    set({ user: null, token: null });
  },

  isAuthenticated: () => !!get().token,
}));

export default useAuthStore;