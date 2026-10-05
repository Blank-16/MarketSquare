"use client";

import { BadgeCheck, KeyRound, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { administrationService } from "@/services/administrationService";
import { ApiError } from "@/types/api-error";

export function InvitationAcceptanceForm() {
  const [token, setToken] = useState<string>();
  const [tokenRead, setTokenRead] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const activationToken = fragment.get("token")?.trim();
    if (activationToken) setToken(activationToken);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    setTokenRead(true);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    if (!token) {
      setError("This activation link is missing its secure token.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await administrationService.acceptInvitation(token, password);
      setComplete(true);
      setToken(undefined);
      setPassword("");
      setConfirmation("");
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "The invitation could not be accepted. Request a new link if this one expired.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!tokenRead) {
    return (
      <p role="status" className="p-10 text-center text-sm font-semibold text-ink-500">
        Reading the secure invitation
      </p>
    );
  }

  if (complete) {
    return (
      <section className="p-7 text-center sm:p-10">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-600">
          <BadgeCheck aria-hidden="true" size={32} />
        </span>
        <p className="eyebrow mt-6 justify-center">Access activated</p>
        <h1 className="display-title mt-3 text-4xl">Your administrator account is ready.</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink-500">
          Sign in with the invited email address and the password you just created.
        </p>
        <Link
          href="/login?next=/admin"
          className="mt-7 inline-flex rounded-full bg-primary px-6 py-3 text-sm font-semibold tracking-tight text-on-primary hover:bg-primary-hover"
        >
          Continue to secure sign in
        </Link>
      </section>
    );
  }

  if (!token) {
    return (
      <section className="p-7 text-center sm:p-10">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-red-50 text-danger-500">
          <KeyRound aria-hidden="true" size={30} />
        </span>
        <h1 className="display-title mt-6 text-4xl">This invitation link is incomplete.</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink-500">
          Ask the super administrator who invited you to issue a new activation link.
        </p>
      </section>
    );
  }

  return (
    <section className="p-7 sm:p-10">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-600">
        <ShieldCheck aria-hidden="true" size={24} />
      </span>
      <p className="eyebrow mt-6">Privileged account setup</p>
      <h1 className="display-title mt-3 text-4xl">Create your administrator password</h1>
      <p className="mt-3 text-sm leading-6 text-ink-500">
        This single-use invitation establishes a privileged account. Use a unique password from a password
        manager.
      </p>
      <form onSubmit={submit} className="mt-7 space-y-5">
        <label className="block text-sm font-semibold" htmlFor="invited-password">
          Password
          <input
            id="invited-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            maxLength={16}
            pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{6,16}$"
            title="Must be 6-16 characters and contain at least one uppercase, lowercase, number, and symbol"
            aria-describedby="invited-password-hint"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-2 h-12 w-full rounded-xl border border-line px-4 font-normal"
          />
        </label>
        <p id="invited-password-hint" className="-mt-4 text-xs text-ink-500">
          6-16 characters. Must contain an uppercase, lowercase, number, and symbol.
        </p>
        <label className="block text-sm font-semibold" htmlFor="invited-password-confirmation">
          Confirm password
          <input
            id="invited-password-confirmation"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            maxLength={16}
            pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{6,16}$"
            title="Must be 6-16 characters and contain at least one uppercase, lowercase, number, and symbol"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            className="mt-2 h-12 w-full rounded-xl border border-line px-4 font-normal"
          />
        </label>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting || password.length < 6 || confirmation.length < 6}
          className="h-12 w-full rounded-full bg-primary font-semibold tracking-tight text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          {submitting ? "Activating account" : "Activate administrator account"}
        </button>
      </form>
    </section>
  );
}
