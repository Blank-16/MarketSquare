"use client";

import { useState, type FormEvent } from "react";
import { BadgeCheck, ShoppingBag, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FormField, Input } from "@/components/ui/Field";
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
      <div className="mx-auto max-w-xl rounded-3xl border border-line bg-surface p-6 shadow-float sm:p-10">
        <p className="eyebrow">Join MarketSquare</p>
        <h1 className="display-title mt-3 text-4xl">Create your account</h1>
        <p className="mt-2 text-sm text-ink-500">Start shopping or open a marketplace store.</p>
        <form onSubmit={submit} className="mt-7 space-y-5">
          <fieldset>
            <legend className="text-sm font-semibold">I want to</legend>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {(
                [
                  { value: "BUYER", title: "Shop", body: "Buy and track orders", icon: ShoppingBag },
                  { value: "SELLER", title: "Sell", body: "List products and fulfill", icon: Store },
                ] as const
              ).map(({ value, title, body, icon: Icon }) => (
                <label
                  key={value}
                  className={`cursor-pointer rounded-2xl border p-4 ${role === value ? "border-brand-500 bg-brand-50 shadow-glow" : "border-teal-500/15 hover:border-brand-500/40 dark:border-slate-700/40"}`}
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
                  <span className="mt-2 block font-semibold tracking-tight">{title}</span>
                  <span className="text-xs text-ink-500">{body}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <FormField label="Email address" htmlFor="email">
            <Input
              id="email"
              autoComplete="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </FormField>
          <FormField
            label="Password"
            htmlFor="password"
            hint="Use 6-16 characters with at least one uppercase, lowercase, number, and symbol."
          >
            <Input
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
            />
          </FormField>
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
              {error}
            </p>
          )}
          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Creating account" : "Create account"}
          </Button>
        </form>
        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-ink-500">
          <BadgeCheck aria-hidden="true" size={15} className="text-success-500" /> By continuing, you agree to
          marketplace policies.
        </p>
        <p className="mt-5 text-center text-sm text-ink-500">
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-brand-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
