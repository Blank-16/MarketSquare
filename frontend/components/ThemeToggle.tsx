"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";

const SWITCH_CLASS = "theme-switching";
const SWITCH_DURATION_MS = 400;

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setMounted(true);
    return () => {
      clearTimeout(timerRef.current);
      document.documentElement.classList.remove(SWITCH_CLASS);
    };
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  function toggle() {
    const root = document.documentElement;
    clearTimeout(timerRef.current);
    root.classList.add(SWITCH_CLASS);
    setTheme(isDark ? "light" : "dark");
    timerRef.current = setTimeout(() => root.classList.remove(SWITCH_CLASS), SWITCH_DURATION_MS);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={toggle}
      className="group relative h-9 w-[4.25rem] shrink-0 rounded-full border border-teal-500/15 bg-canvas-2/80 p-0.5 hover:border-brand-500/40 hover:shadow-glow dark:border-slate-700/40"
    >
      <Sun
        aria-hidden="true"
        size={14}
        className="absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-500 opacity-0 transition-opacity duration-300 dark:opacity-100"
      />
      <Moon
        aria-hidden="true"
        size={14}
        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-500 opacity-100 transition-opacity duration-300 dark:opacity-0"
      />
      <span
        aria-hidden="true"
        className="relative grid h-8 w-8 translate-x-0 place-items-center rounded-full bg-primary text-on-primary shadow-glow transition-transform duration-300 ease-out group-hover:scale-105 dark:translate-x-8"
      >
        <Sun
          size={15}
          className="absolute rotate-0 scale-100 opacity-100 transition-all duration-300 dark:-rotate-90 dark:scale-50 dark:opacity-0"
        />
        <Moon
          size={15}
          className="absolute rotate-90 scale-50 opacity-0 transition-all duration-300 dark:rotate-0 dark:scale-100 dark:opacity-100"
        />
      </span>
    </button>
  );
}
