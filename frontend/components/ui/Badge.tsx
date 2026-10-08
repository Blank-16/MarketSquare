import type { ReactNode } from "react";

export type BadgeTone = "accent" | "warn" | "info" | "muted";

const tones: Record<BadgeTone, string> = {
  accent: "bg-accent-400 text-on-accent",
  warn: "bg-amber-50 text-amber-700",
  info: "bg-brand-50 text-brand-700",
  muted: "bg-board text-white",
};

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <span className={`rounded-sm px-2 py-0.5 text-sm leading-5 font-medium ${tones[tone]}`}>{children}</span>
  );
}
