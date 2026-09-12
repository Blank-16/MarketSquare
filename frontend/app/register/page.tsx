"use client";

import { useState, type FormEvent } from "react";
import { BadgeCheck, ShoppingBag, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authService } from "@/services/authService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError } from "@/types/api-error";
import type { SelfServiceRole } from "@/types/auth";

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<SelfServiceRole>("BUYER");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(undefined);
    try {
      setSession(await authService.register({ email: email.trim(), password, role }));
      router.replace(role === "SELLER" ? "/seller/dashboard" : "/");
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Account creation failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container-shell py-10 sm:py-16">
      <div className="mx-auto max-w-xl rounded-[2rem] border border-line bg-surface p-6 shadow-float sm:p-10">
        <p className="eyebrow">Join MarketSquare</p>
        <h1 className="display-title mt-3 text-4xl">Create your account</h1>
        <p className="mt-2 text-sm text-ink-500">Start shopping or open a marketplace store.</p>
        <form onSubmit={submit} className="mt-7 space-y-5">
          <fieldset>
            <legend className="text-sm font-bold">I want to</legend>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {(
                [
                  { value: "BUYER", title: "Shop", body: "Buy and track orders", icon: ShoppingBag },
                  { value: "SELLER", title: "Sell", body: "List products and fulfill", icon: Store },
                ] as const
              ).map(({ value, title, body, icon: Icon }) => (
                <label
                  key={value}
                  className={`cursor-pointer rounded-[1.25rem] border p-4 ${role === value ? "border-brand-500 bg-brand-50 ring-2 ring-brand-100" : "border-line"}`}
                >
                  <input
                    type="radio"
                    name="role"
                    value={value}
                    checked={role === value}
                    onChange={() => setRole(value)}
                    className="sr-only"
                  />
                  <Icon aria-hidden="true" className="text-brand-600" size={21} />
                  <span className="mt-2 block font-black">{title}</span>
                  <span className="text-xs text-ink-500">{body}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm font-bold" htmlFor="email">
            Email address
            <input
              id="email"
              autoComplete="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 h-12 w-full rounded-md border border-line px-4 font-normal"
            />
          </label>
          <label className="block text-sm font-bold" htmlFor="password">
            Password
            <input
              id="password"
              autoComplete="new-password"
              type="password"
              required
              minLength={6}
              maxLength={16}
              pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{6,16}$"
              title="Must be 6-16 characters and contain at least one uppercase, lowercase, number, and symbol"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 h-12 w-full rounded-md border border-line px-4 font-normal"
            />
            <span className="mt-1 block text-xs font-normal text-ink-500">
              Use 6-16 characters with at least one uppercase, lowercase, number, and symbol.
            </span>
          </label>
          {error && (
            <p role="alert" className="rounded-md bg-red-50 p-3 text-sm font-semibold text-danger-500">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="h-12 w-full rounded-full bg-brand-600 font-black text-white hover:bg-brand-deep disabled:opacity-60"
          >
            {submitting ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-ink-500">
          <BadgeCheck aria-hidden="true" size={15} className="text-success-500" /> By continuing, you agree to
          marketplace policies.
        </p>
        <p className="mt-5 text-center text-sm text-ink-500">
          Already registered?{" "}
          <Link href="/login" className="font-bold text-brand-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
