"use client";

import { useEffect, useState, type FormEvent } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authService } from "@/services/authService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError } from "@/types/api-error";

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);

  useEffect(() => {
    setPasswordChanged(new URLSearchParams(window.location.search).get("passwordChanged") === "1");
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setSubmitting(true);
    try {
      setSession(await authService.login({ email: email.trim(), password }));
      const destination = new URLSearchParams(window.location.search).get("next");
      router.replace(destination?.startsWith("/") && !destination.startsWith("//") ? destination : "/");
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Sign in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container-shell py-10 sm:py-16">
      <div className="mx-auto grid max-w-4xl overflow-hidden rounded-[2rem] border border-line shadow-float md:grid-cols-[0.9fr_1.1fr]">
        <section className="paper-grid hidden bg-brand-deep p-10 text-white md:flex md:flex-col md:justify-between">
          <div>
            <p className="display-title text-3xl">
              Market<span className="text-accent-400">Square</span>
            </p>
            <h1 className="display-title mt-14 text-5xl leading-[1.05]">Welcome back to the square.</h1>
            <p className="mt-5 leading-7 text-brand-100">
              Track orders, manage returns, save products, and check out faster from your account.
            </p>
          </div>
          <p className="flex items-center gap-2 text-sm text-brand-100">
            <ShieldCheck aria-hidden="true" size={18} /> Protected sessions and secure payments
          </p>
        </section>
        <section className="bg-surface p-6 sm:p-10">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-600">
            <LockKeyhole aria-hidden="true" />
          </div>
          <h2 className="display-title mt-5 text-4xl">Sign in</h2>
          <p className="mt-2 text-sm text-ink-500">Use your MarketSquare buyer, seller, or admin account.</p>
          {passwordChanged && (
            <p role="status" className="mt-5 rounded-md bg-brand-50 p-3 text-sm font-semibold text-brand-700">
              Password updated. Sign in again on this device.
            </p>
          )}
          <form onSubmit={submit} className="mt-8 space-y-5">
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
                autoComplete="current-password"
                type="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-2 h-12 w-full rounded-md border border-line px-4 font-normal"
              />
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
              {submitting ? "Signing in…" : "Sign in securely"}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-ink-500">
            New to MarketSquare?{" "}
            <Link href="/register" className="font-bold text-brand-600 hover:underline">
              Create an account
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
