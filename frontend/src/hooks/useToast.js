import { create } from "zustand";

let nextId = 0;

const useToastStore = create((set) => ({
  toasts: [],

  add: (message, type = "info", duration = 3500) => {
    const id = ++nextId;
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, duration);
  },

  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

// Standalone helper so any file can call toast() without a hook
export const toast = {
  success: (msg, dur)  => useToastStore.getState().add(msg, "success", dur),
  error:   (msg, dur)  => useToastStore.getState().add(msg, "error",   dur),
  info:    (msg, dur)  => useToastStore.getState().add(msg, "info",    dur),
  warning: (msg, dur)  => useToastStore.getState().add(msg, "warning", dur),
};

export default useToastStore;
