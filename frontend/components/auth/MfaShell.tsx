import { Fingerprint, LockKeyhole, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

interface MfaShellProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

export function MfaShell({ eyebrow, title, description, children }: MfaShellProps) {
  return (
    <main className="container-shell py-10 sm:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-float lg:grid-cols-[0.82fr_1.18fr]">
        <section className="paper-grid flex flex-col justify-between bg-board p-7 text-white sm:p-10">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold tracking-tight tracking-[0.16em] text-accent-400 uppercase">
              <LockKeyhole aria-hidden="true" size={15} /> {eyebrow}
            </p>
            <h1 className="display-title mt-5 text-4xl leading-tight sm:text-5xl">{title}</h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-slate-300">{description}</p>
          </div>
          <div className="mt-10 grid gap-3 text-xs text-slate-300 sm:grid-cols-2 lg:grid-cols-1">
            <p className="flex items-center gap-2">
              <Fingerprint aria-hidden="true" className="text-accent-400" size={17} /> One-time codes are
              accepted once
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck aria-hidden="true" className="text-accent-400" size={17} /> Privileged sessions
              expire automatically
            </p>
          </div>
        </section>
        <section className="p-6 sm:p-10">{children}</section>
      </div>
    </main>
  );
}
