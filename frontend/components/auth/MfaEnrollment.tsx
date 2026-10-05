"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, Clipboard, KeyRound, LoaderCircle, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { mfaService } from "@/services/mfaService";
import { ApiError } from "@/types/api-error";
import type { MfaEnrollmentVerificationResponse } from "@/types/mfa";

interface MfaEnrollmentProps {
  onComplete: (result: MfaEnrollmentVerificationResponse) => void;
}

export function MfaEnrollment({ onComplete }: MfaEnrollmentProps) {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const enrollment = useMutation({ mutationFn: mfaService.beginEnrollment });
  const verification = useMutation({
    mutationFn: () => mfaService.completeEnrollment({ code }),
    onSuccess: onComplete,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    verification.mutate();
  }

  async function copySecret() {
    if (!enrollment.data) return;
    try {
      await navigator.clipboard.writeText(enrollment.data.secret);
      setCopyFailed(false);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch {
      setCopyFailed(true);
    }
  }

  if (!enrollment.data) {
    return (
      <div className="flex min-h-[28rem] flex-col justify-center">
        <div className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-700">
          <KeyRound aria-hidden="true" />
        </div>
        <p className="mt-6 text-xs font-semibold tracking-tight tracking-[0.14em] text-brand-700 uppercase">
          Required setup
        </p>
        <h2 className="display-title mt-2 text-4xl">Protect your staff account.</h2>
        <p className="mt-4 max-w-xl text-sm leading-7 text-ink-500">
          Administrative tools require a password and a rotating code from an authenticator app. Starting
          again replaces any unfinished setup key.
        </p>
        <div className="mt-6 rounded-xl border border-line bg-canvas p-4 text-sm leading-6 text-ink-700">
          Install or open a standards-based authenticator app before continuing. MarketSquare never sends the
          setup secret to a third-party QR service.
        </div>
        {enrollment.error && (
          <MfaError error={enrollment.error} fallback="Authenticator setup could not start." />
        )}
        <button
          type="button"
          disabled={enrollment.isPending}
          onClick={() => enrollment.mutate()}
          className="mt-7 inline-flex h-12 w-fit items-center gap-2 rounded-full bg-primary px-6 font-semibold tracking-tight text-on-primary hover:bg-primary-hover disabled:opacity-60"
        >
          {enrollment.isPending ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" size={18} />
          ) : (
            <QrCode aria-hidden="true" size={18} />
          )}
          {enrollment.isPending ? "Creating secure setup" : "Set up authenticator"}
        </button>
      </div>
    );
  }

  return (
    <div>
      <p className="text-xs font-semibold tracking-tight tracking-[0.14em] text-brand-700 uppercase">
        Scan and confirm
      </p>
      <h2 className="display-title mt-2 text-4xl">Connect your authenticator.</h2>
      <p className="mt-3 text-sm leading-6 text-ink-500">
        Scan the code, or enter the setup key manually, then submit the current six-digit code.
      </p>
      <div className="mt-6 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="w-fit rounded-2xl border border-line bg-surface p-3 shadow-card">
          <QRCodeSVG
            value={enrollment.data.otpAuthUri}
            size={184}
            level="M"
            marginSize={1}
            title="MarketSquare authenticator setup code"
          />
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wider text-ink-500 uppercase">Manual setup key</p>
          <code
            aria-label="Authenticator setup key"
            className="mt-2 block break-all rounded-xl bg-board p-3 text-sm font-semibold tracking-[0.12em] text-white"
          >
            {enrollment.data.secret}
          </code>
          <button
            type="button"
            onClick={() => void copySecret()}
            className="mt-3 inline-flex items-center gap-2 text-xs font-semibold tracking-tight text-brand-700"
          >
            {copied ? <Check aria-hidden="true" size={15} /> : <Clipboard aria-hidden="true" size={15} />}
            {copied ? "Setup key copied" : "Copy setup key"}
          </button>
          {copyFailed && (
            <p role="alert" className="mt-2 text-xs font-semibold text-danger-500">
              Copy was blocked by the browser. Select the setup key manually.
            </p>
          )}
        </div>
      </div>
      <form onSubmit={submit} className="mt-7">
        <label htmlFor="mfa-enrollment-code" className="text-sm font-semibold tracking-tight">
          Six-digit code
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="mfa-enrollment-code"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            required
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            className="h-12 min-w-0 flex-1 rounded-xl border border-line px-4 text-lg font-semibold tracking-tight tracking-[0.3em]"
          />
          <button
            type="submit"
            disabled={code.length !== 6 || verification.isPending}
            className="h-12 rounded-full bg-primary px-6 font-semibold tracking-tight text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            {verification.isPending ? "Verifying" : "Verify and enable"}
          </button>
        </div>
      </form>
      {verification.error && (
        <MfaError error={verification.error} fallback="The code could not be verified." />
      )}
    </div>
  );
}

function MfaError({ error, fallback }: { error: Error; fallback: string }) {
  return (
    <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
      {error instanceof ApiError ? error.message : fallback}
    </p>
  );
}
