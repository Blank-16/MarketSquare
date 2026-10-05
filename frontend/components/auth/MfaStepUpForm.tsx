"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useAuthStore } from "@/hooks/useAuthStore";
import { isCompleteRecoveryCode, normalizeRecoveryCode, normalizeTotp } from "@/lib/mfa";
import { mfaService } from "@/services/mfaService";
import { ApiError } from "@/types/api-error";

type VerificationMethod = "totp" | "recovery";

export function MfaStepUpForm() {
  const setSession = useAuthStore((state) => state.setSession);
  const [method, setMethod] = useState<VerificationMethod>("totp");
  const [value, setValue] = useState("");
  const verification = useMutation({
    mutationFn: () =>
      method === "totp"
        ? mfaService.verifyTotp({ code: value })
        : mfaService.verifyRecoveryCode({ recoveryCode: value }),
    onSuccess: setSession,
  });

  function selectMethod(nextMethod: VerificationMethod) {
    setMethod(nextMethod);
    setValue("");
    verification.reset();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    verification.mutate();
  }

  const isComplete = method === "totp" ? value.length === 6 : isCompleteRecoveryCode(value);

  return (
    <div className="flex min-h-[28rem] flex-col justify-center">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-700">
        <ShieldCheck aria-hidden="true" />
      </div>
      <p className="mt-6 text-xs font-semibold tracking-tight tracking-[0.14em] text-brand-700 uppercase">
        Identity check
      </p>
      <h2 className="display-title mt-2 text-4xl">Confirm it’s you.</h2>
      <p className="mt-3 max-w-xl text-sm leading-7 text-ink-500">
        Enter a fresh authenticator code before opening privileged marketplace controls.
      </p>
      <div
        className="mt-6 flex w-fit rounded-full bg-canvas p-1"
        role="group"
        aria-label="Verification method"
      >
        <MethodButton selected={method === "totp"} onClick={() => selectMethod("totp")}>
          Authenticator code
        </MethodButton>
        <MethodButton selected={method === "recovery"} onClick={() => selectMethod("recovery")}>
          Recovery code
        </MethodButton>
      </div>
      <form onSubmit={submit} className="mt-6">
        <label htmlFor="mfa-step-up-code" className="text-sm font-semibold tracking-tight">
          {method === "totp" ? "Six-digit code" : "Single-use recovery code"}
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="mfa-step-up-code"
            autoFocus
            autoComplete={method === "totp" ? "one-time-code" : "off"}
            inputMode={method === "totp" ? "numeric" : "text"}
            required
            maxLength={method === "totp" ? 6 : 19}
            value={value}
            onChange={(event) =>
              setValue(
                method === "totp"
                  ? normalizeTotp(event.target.value)
                  : normalizeRecoveryCode(event.target.value),
              )
            }
            className="h-12 min-w-0 flex-1 rounded-xl border border-line px-4 text-base font-semibold tracking-tight tracking-[0.2em] uppercase"
          />
          <button
            type="submit"
            disabled={!isComplete || verification.isPending}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 font-semibold tracking-tight text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            <KeyRound aria-hidden="true" size={17} />
            {verification.isPending ? "Checking" : "Unlock controls"}
          </button>
        </div>
      </form>
      {verification.error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
          {verification.error instanceof ApiError
            ? verification.error.message
            : "Multi-factor verification could not be completed."}
        </p>
      )}
    </div>
  );
}

function MethodButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-full px-4 py-2 text-xs font-semibold tracking-tight ${selected ? "bg-surface text-ink-950 shadow-card" : "text-ink-500"}`}
    >
      {children}
    </button>
  );
}
