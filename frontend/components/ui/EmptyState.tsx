import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({
  icon: Icon,
  title,
  body,
  children,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <main className="container-shell py-24 text-center">
      <Icon aria-hidden="true" size={28} strokeWidth={1.25} className="mx-auto text-ink-500" />
      <h1 className="display-title mt-6 text-4xl">{title}</h1>
      {body && <p className="serif mx-auto mt-3 max-w-sm text-lg text-ink-700">{body}</p>}
      {children && <div className="mt-6 flex justify-center">{children}</div>}
    </main>
  );
}
