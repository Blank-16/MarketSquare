import { create } from "zustand";

export type ToastType = "error" | "warning" | "success" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  duration?: number;
}

export const MAX_VISIBLE_TOASTS = 4;

interface ToastState {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, "id">) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;
}

function createToastId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
  );
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  addToast: (toast) => {
    const duplicate = get().toasts.find(
      (existing) =>
        existing.type === toast.type && existing.title === toast.title && existing.message === toast.message,
    );
    if (duplicate) return duplicate.id;
    const id = createToastId();
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }].slice(-MAX_VISIBLE_TOASTS) }));
    return id;
  },
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
  clearToasts: () => set({ toasts: [] }),
}));

export const toast = {
  error: (message: string, title?: string, duration = 4500) =>
    useToastStore.getState().addToast({ type: "error", message, title, duration }),
  warning: (message: string, title?: string, duration = 4000) =>
    useToastStore.getState().addToast({ type: "warning", message, title, duration }),
  success: (message: string, title?: string, duration = 3000) =>
    useToastStore.getState().addToast({ type: "success", message, title, duration }),
  info: (message: string, title?: string, duration = 3000) =>
    useToastStore.getState().addToast({ type: "info", message, title, duration }),
  dismiss: (id: string) => useToastStore.getState().removeToast(id),
};
