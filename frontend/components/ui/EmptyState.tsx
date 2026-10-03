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
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-700">
        <Icon aria-hidden="true" size={26} />
      </span>
      <h1 className="display-title mt-6 text-3xl">{title}</h1>
      {body && <p className="mx-auto mt-2 max-w-sm text-sm text-ink-500">{body}</p>}
      {children && <div className="mt-6 flex justify-center">{children}</div>}
    </main>
  );
}
