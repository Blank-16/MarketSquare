"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { AdminWorkspace } from "@/components/admin/AdminWorkspace";
import { StaffMfaBoundary } from "@/components/auth/StaffMfaBoundary";
import { useAuthStore } from "@/hooks/useAuthStore";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";

export default function AdminPage() {
  const sessionReady = useAuthStore((state) => state.sessionReady);
  const permissions = useAuthStore((state) => state.permissions);
  const canAccessAdmin = hasStaffPermission(permissions, staffPermissions.adminAccess);

  if (!sessionReady) {
    return (
      <main className="container-shell py-20 text-center" role="status">
        <ShieldCheck aria-hidden="true" className="mx-auto animate-pulse text-brand-600" size={40} />
        <p className="mt-4 text-sm font-semibold text-ink-500">Verifying operations access</p>
      </main>
    );
  }

  if (!canAccessAdmin) {
    return (
      <main className="container-shell py-20 text-center">
        <ShieldCheck aria-hidden="true" className="mx-auto text-brand-600" size={48} />
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">Administrator access required</h1>
        <Link
          href="/login?next=/admin"
          className="mt-5 inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary"
        >
          Sign in
        </Link>
      </main>
    );
  }

  return (
    <StaffMfaBoundary areaName="Marketplace operations">
      <AdminWorkspace />
    </StaffMfaBoundary>
  );
}
