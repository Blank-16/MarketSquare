import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { blend, contrastRatio, parseColor, readTokens } from "@/lib/contrast";

const css = readFileSync(fileURLToPath(new URL("../app/globals.css", import.meta.url)), "utf8");

const themes = {
  light: { ...readTokens(css, ":root") },
  dark: { ...readTokens(css, ":root"), ...readTokens(css, ':root[data-theme="dark"]') },
} as const;

type Theme = keyof typeof themes;

function color(theme: Theme, name: string) {
  const value = themes[theme][name];
  if (value === undefined) throw new Error(`Missing token ${name} in ${theme}`);
  return parseColor(value);
}

function glassOverCanvas(theme: Theme) {
  return blend(color(theme, "glass-bg"), color(theme, "base-canvas"));
}

const AA_TEXT = 4.5;
const AA_UI = 3;

describe.each(["light", "dark"] as const)("%s theme contrast", (theme) => {
  const textPairs: Array<[string, string, string, number?]> = [
    ["ink-950 on canvas", "base-ink-950", "base-canvas"],
    ["ink-700 on canvas", "base-ink-700", "base-canvas"],
    ["ink-500 on canvas", "base-ink-500", "base-canvas"],
    ["ink-500 on canvas-2", "base-ink-500", "base-canvas-2"],
    ["ink-500 on surface", "base-ink-500", "base-surface"],
    ["brand-700 on canvas", "base-brand-700", "base-canvas"],
    ["brand-700 on brand-50", "base-brand-700", "base-brand-50"],
    ["success on canvas", "base-success-500", "base-canvas"],
    ["danger on canvas", "base-danger-500", "base-canvas"],
    ["on-primary on primary", "base-on-primary", "base-primary"],
    ["on-primary on primary-hover", "base-on-primary", "base-primary-hover"],
    ["on-accent on accent-400", "base-on-accent", "base-accent-400"],
    ["on-accent on accent-500", "base-on-accent", "base-accent-500"],
    ["on-status on success", "base-on-status", "base-success-500"],
    ["on-status on danger", "base-on-status", "base-danger-500"],
    ["amber text on amber tint", "tint-amber-text", "tint-amber"],
    ["violet text on violet tint", "tint-violet-text", "tint-violet"],
    ["orange text on orange tint", "tint-orange-text", "tint-orange"],
    ["danger on red tint", "base-danger-500", "tint-red"],
    ["brand-700 on slate-100", "base-brand-700", "tint-neutral-100"],
  ];

  it.each(textPairs)("%s meets AA text contrast", (_label, fg, bg) => {
    expect(contrastRatio(color(theme, fg), color(theme, bg))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each([
    ["ink-950", "base-ink-950"],
    ["ink-700", "base-ink-700"],
    ["ink-500", "base-ink-500"],
    ["brand-700", "base-brand-700"],
  ])("%s on translucent glass meets AA text contrast", (_label, fg) => {
    expect(contrastRatio(color(theme, fg), glassOverCanvas(theme))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("white on brand-600 and brand-deep (legacy screens) meets AA", () => {
    const white = parseColor("#ffffff");
    expect(contrastRatio(white, color(theme, "base-brand-600"))).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(white, color(theme, "base-brand-deep"))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("white on the board surface meets AA", () => {
    expect(contrastRatio(parseColor("#ffffff"), color(theme, "base-board"))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("focus ring is visible against canvas and glass", () => {
    const ring = color(theme, "focus-ring");
    expect(contrastRatio(ring, color(theme, "base-canvas"))).toBeGreaterThanOrEqual(AA_UI);
    expect(contrastRatio(ring, glassOverCanvas(theme))).toBeGreaterThanOrEqual(AA_UI);
  });
});
