"use client";

import { Activity, ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { AdministratorDirectory } from "@/components/platform/AdministratorDirectory";
import { AuditTimeline } from "@/components/platform/AuditTimeline";
import { InvitationManager } from "@/components/platform/InvitationManager";
import { PlatformAccessRequired } from "@/components/platform/PlatformAccessRequired";
import { useAuthStore } from "@/hooks/useAuthStore";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";

export default function PlatformPage() {
  const sessionReady = useAuthStore((state) => state.sessionReady);
  const permissions = useAuthStore((state) => state.permissions);
  const canManageAdministrators = hasStaffPermission(permissions, staffPermissions.administratorsManage);
  const canReadAudit = hasStaffPermission(permissions, staffPermissions.auditRead);

  if (!sessionReady) {
    return (
      <main className="container-shell py-20 text-center" role="status">
        <ShieldCheck aria-hidden="true" className="mx-auto animate-pulse text-brand-600" size={40} />
        <p className="mt-4 text-sm font-bold text-ink-500">Verifying platform access…</p>
      </main>
    );
  }

  if (!canManageAdministrators) return <PlatformAccessRequired />;

  return (
    <main className="container-shell py-8 sm:py-10">
      <section className="paper-grid overflow-hidden rounded-[2rem] bg-ink-950 text-white shadow-float">
        <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="flex items-center gap-2 text-xs font-black tracking-[0.16em] text-accent-400 uppercase">
              <LockKeyhole aria-hidden="true" size={15} /> Platform control plane
            </p>
            <h1 className="display-title mt-4 max-w-3xl text-4xl leading-tight sm:text-5xl">
              Govern privileged access with a complete evidence trail.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-stone-300">
              Invite administrators, suspend access, and review every identity transition from one restricted
              workspace.
            </p>
          </div>
          <Link
            href="/admin"
            className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-black text-ink-950"
          >
            Marketplace operations <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
        <div className="grid border-t border-white/10 sm:grid-cols-3">
          {[
            ["Least privilege", "Separate operational and platform permissions"],
            ["Immediate control", "Disablement invalidates active staff credentials"],
            ["Append only", "Database-enforced lifecycle audit records"],
          ].map(([title, detail]) => (
            <div key={title} className="border-white/10 p-5 sm:border-r last:sm:border-r-0">
              <p className="flex items-center gap-2 text-sm font-black">
                <Activity aria-hidden="true" size={15} className="text-accent-400" /> {title}
              </p>
              <p className="mt-1 text-xs text-stone-400">{detail}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-7 space-y-7">
        <AdministratorDirectory />
        <InvitationManager />
        {canReadAudit && <AuditTimeline />}
      </div>
    </main>
  );
}
