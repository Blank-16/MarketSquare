"use client";

import { useState, type ReactNode } from "react";
import { MfaEnrollment } from "@/components/auth/MfaEnrollment";
import { MfaShell } from "@/components/auth/MfaShell";
import { MfaStepUpForm } from "@/components/auth/MfaStepUpForm";
import { RecoveryCodesPanel } from "@/components/auth/RecoveryCodesPanel";
import { useAuthStore } from "@/hooks/useAuthStore";
import type { MfaEnrollmentVerificationResponse } from "@/types/mfa";

interface StaffMfaBoundaryProps {
  areaName: string;
  children: ReactNode;
}

export function StaffMfaBoundary({ areaName, children }: StaffMfaBoundaryProps) {
  const sessionReady = useAuthStore((state) => state.sessionReady);
  const mfaEnabled = useAuthStore((state) => state.mfaEnabled);
  const mfaVerified = useAuthStore((state) => state.mfaVerified);
  const setSession = useAuthStore((state) => state.setSession);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>();

  function completeEnrollment(result: MfaEnrollmentVerificationResponse) {
    setSession(result.session);
    setRecoveryCodes(result.recoveryCodes);
  }

  if (!sessionReady) {
    return (
      <main className="container-shell py-20 text-center" role="status">
        <p className="text-sm font-semibold text-ink-500">Verifying staff session</p>
      </main>
    );
  }

  if (recoveryCodes) {
    return (
      <MfaShell
        eyebrow="Setup complete"
        title="Your second factor is active."
        description="Recovery codes are the fallback when your authenticator is unavailable. Treat them like passwords."
      >
        <RecoveryCodesPanel codes={recoveryCodes} onContinue={() => setRecoveryCodes(undefined)} />
      </MfaShell>
    );
  }

  if (mfaVerified) return children;

  return (
    <MfaShell
      eyebrow={areaName}
      title={mfaEnabled ? "One more check before you enter." : "Privileged work deserves a second lock."}
      description={`MarketSquare requires a recent second factor before granting access to ${areaName.toLowerCase()}.`}
    >
      {mfaEnabled ? <MfaStepUpForm /> : <MfaEnrollment onComplete={completeEnrollment} />}
    </MfaShell>
  );
}
