"use client";

import { ShieldCheck } from "lucide-react";
import { StaffMfaBoundary } from "@/components/auth/StaffMfaBoundary";
import { PlatformAccessRequired } from "@/components/platform/PlatformAccessRequired";
import { PlatformWorkspace } from "@/components/platform/PlatformWorkspace";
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
        <p className="mt-4 text-sm font-semibold text-ink-500">Verifying platform access</p>
      </main>
    );
  }

  if (!canManageAdministrators) return <PlatformAccessRequired />;

  return (
    <StaffMfaBoundary areaName="Platform control plane">
      <PlatformWorkspace canReadAudit={canReadAudit} />
    </StaffMfaBoundary>
  );
}
