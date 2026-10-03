import type { ReactNode } from "react";

export type BadgeTone = "accent" | "warn" | "info" | "muted";

const tones: Record<BadgeTone, string> = {
  accent: "bg-accent-400 text-on-accent",
  warn: "border border-amber-300/70 bg-amber-50 text-amber-700",
  info: "border border-brand-500/30 bg-brand-50 text-brand-700",
  muted: "bg-board text-white",
};

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[11px] leading-none font-semibold tracking-tight ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
