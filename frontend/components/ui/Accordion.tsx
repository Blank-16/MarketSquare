"use client";

import { ChevronDown } from "lucide-react";
import { useRef, type ReactNode } from "react";

export function AccordionSection({
  id,
  title,
  meta,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  meta?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  function toggle() {
    // Collapsing makes the panel inert, which would silently drop focus to the body.
    if (open && panelRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
    onToggle();
  }

  return (
    <section
      id={id}
      className="scroll-mt-32 border-b border-teal-500/10 last:border-b-0 dark:border-slate-700/30"
    >
      <h2>
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          id={`${id}-trigger`}
          aria-controls={`${id}-panel`}
          onClick={toggle}
          className="flex w-full items-center justify-between gap-4 py-5 text-left"
        >
          <span className="text-base font-semibold tracking-tight">{title}</span>
          <span className="flex items-center gap-3 text-xs text-ink-500">
            {meta}
            <ChevronDown
              aria-hidden="true"
              size={18}
              className={`transition-transform duration-300 ease-out ${open ? "rotate-180" : ""}`}
            />
          </span>
        </button>
      </h2>
      <div
        ref={panelRef}
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-trigger`}
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="overflow-hidden">
          <div className="pb-6">{children}</div>
        </div>
      </div>
    </section>
  );
}
