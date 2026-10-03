"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useToastStore, type ToastItem, type ToastType } from "@/hooks/useToast";

const DEFAULT_DURATION_MS = 4000;
const EXIT_DURATION_MS = 200;

const toneByType: Record<ToastType, { icon: ReactNode; border: string; accent: string }> = {
  error: {
    icon: <AlertCircle className="h-5 w-5 shrink-0 text-danger-500" aria-hidden="true" />,
    border: "border-danger-500/40",
    accent: "bg-danger-500",
  },
  warning: {
    icon: <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />,
    border: "border-amber-300/60",
    accent: "bg-amber-500",
  },
  success: {
    icon: <CheckCircle2 className="h-5 w-5 shrink-0 text-success-500" aria-hidden="true" />,
    border: "border-success-500/40",
    accent: "bg-success-500",
  },
  info: {
    icon: <Info className="h-5 w-5 shrink-0 text-brand-500" aria-hidden="true" />,
    border: "border-brand-500/40",
    accent: "bg-brand-500",
  },
};

/** Auto-dismiss timer that pauses while the pointer or keyboard focus is on the toast. */
function useAutoDismiss(durationMs: number, onExpire: () => void, paused: boolean) {
  const remainingRef = useRef(durationMs);
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (paused) return;
    startedAtRef.current = Date.now();
    const timer = setTimeout(onExpire, remainingRef.current);
    return () => {
      clearTimeout(timer);
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAtRef.current));
    };
  }, [paused, onExpire]);
}

function ToastNotification({ toast }: { toast: ToastItem }) {
  const removeToast = useToastStore((state) => state.removeToast);
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const duration = toast.duration ?? DEFAULT_DURATION_MS;

  const dismiss = useCallback(() => setLeaving(true), []);
  useAutoDismiss(duration, dismiss, paused || leaving);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => removeToast(toast.id), EXIT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [leaving, removeToast, toast.id]);

  const tone = toneByType[toast.type];

  return (
    <div
      role={toast.type === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`${leaving ? "toast-leave" : "toast-enter"} frost glass-strong pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-2xl border p-4 pl-5 text-ink-950 shadow-card ${tone.border}`}
    >
      <span aria-hidden="true" className={`absolute inset-y-3 left-0 w-0.5 rounded-full ${tone.accent}`} />
      {tone.icon}
      <div className="min-w-0 flex-1">
        {toast.title && (
          <p className="mb-0.5 text-sm leading-tight font-semibold tracking-tight">{toast.title}</p>
        )}
        <p className="text-xs leading-relaxed break-words text-ink-700">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="-mt-1 -mr-1 grid h-7 w-7 place-items-center rounded-full text-ink-500 hover:bg-brand-50 hover:text-ink-950"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
      <span
        aria-hidden="true"
        style={
          {
            "--toast-duration": `${duration}ms`,
            animationPlayState: paused ? "paused" : "running",
          } as React.CSSProperties
        }
        className={`toast-progress absolute right-0 bottom-0 left-0 h-0.5 opacity-60 ${tone.accent}`}
      />
    </div>
  );
}

export function ToastContainer() {
  const toasts = useToastStore((state) => state.toasts);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-5 right-5 z-[9999] flex w-full max-w-sm flex-col gap-2.5"
    >
      {toasts.map((toast) => (
        <ToastNotification key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
