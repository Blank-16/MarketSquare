"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authService } from "@/services/authService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError } from "@/types/api-error";
import type { UserRole } from "@/types/auth";
import Link from "next/link";

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("BUYER");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const auth = await authService.register({ email, password, role });
      setSession(auth);
      router.push(role === "SELLER" ? "/seller/dashboard" : "/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl overflow-hidden rounded-2xl bg-surface-container-low shadow-sm border border-outline-variant/30 min-h-[600px] mt-8">
      {/* Left Side: Image */}
      <div className="hidden w-1/2 relative bg-surface-variant md:block">
        <img
          alt="Handcrafted pottery"
          className="absolute inset-0 h-full w-full object-cover"
          src="https://lh3.googleusercontent.com/aida-public/AB6AXuBgBC4LlNaoubwqTyzW5narvThRAjpfyZZiKCiksxULP7E8YWitl6x5Vmv1ugRvkI2pqDQrMQJIe2wVgQ_iTuCV3YsRfrH-jjhdKnylHzusyzYqGbmZvakZFRRCiHLoABxDi8wRmujAzA-ECg3kvrBwSuLGhYvHNMMwkA44ngX-F8mUre-yU1HbkrKW1rJxWGh_Ix-g4rhHjCDEpvaznH6LIOdp9qmir3jGiXM6uPqUdH5wOl2WJKeH6EqKvEaQf-r97R6Fxk6giw"
        />
        <div className="absolute inset-0 bg-background/10 backdrop-blur-[1px]"></div>
      </div>

      {/* Right Side: Form */}
      <div className="flex w-full flex-col items-center justify-center p-8 md:w-1/2 md:p-16">
        <div className="w-full max-w-sm space-y-10">
          <div className="text-center md:text-left">
            <h1 className="font-display mb-2 text-4xl tracking-tighter text-on-surface">ARTISAN</h1>
            <p className="font-body text-lg text-on-surface-variant">Join the community.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Intent Toggle */}
            <div className="flex items-center gap-6">
              <label className="group relative flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="intent"
                  value="BUYER"
                  checked={role === "BUYER"}
                  onChange={() => setRole("BUYER")}
                  className="peer sr-only"
                />
                <div className="flex h-4 w-4 items-center justify-center rounded-full border border-outline transition-colors peer-checked:border-primary peer-checked:bg-primary">
                  <div className="hidden h-1.5 w-1.5 rounded-full bg-surface peer-checked:block"></div>
                </div>
                <span className="font-label-caps text-xs tracking-widest uppercase text-on-surface-variant transition-colors peer-checked:text-on-surface">
                  Shop
                </span>
              </label>

              <label className="group relative flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="intent"
                  value="SELLER"
                  checked={role === "SELLER"}
                  onChange={() => setRole("SELLER")}
                  className="peer sr-only"
                />
                <div className="flex h-4 w-4 items-center justify-center rounded-full border border-outline transition-colors peer-checked:border-primary peer-checked:bg-primary">
                  <div className="hidden h-1.5 w-1.5 rounded-full bg-surface peer-checked:block"></div>
                </div>
                <span className="font-label-caps text-xs tracking-widest uppercase text-on-surface-variant transition-colors peer-checked:text-on-surface">
                  Sell
                </span>
              </label>
            </div>

            <div className="space-y-6">
              <div className="relative">
                <input
                  id="email"
                  type="email"
                  required
                  placeholder="Email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="peer w-full border-0 border-b border-outline-variant bg-transparent px-0 py-3 text-on-surface placeholder-transparent transition-colors focus:border-primary focus:ring-0"
                />
                <label
                  htmlFor="email"
                  className="absolute left-0 top-3 cursor-text text-on-surface-variant transition-all peer-placeholder-shown:top-3 peer-placeholder-shown:text-base peer-focus:-top-4 peer-focus:text-xs peer-focus:text-primary"
                >
                  Email Address
                </label>
              </div>

              <div className="relative">
                <input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  placeholder="Password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="peer w-full border-0 border-b border-outline-variant bg-transparent px-0 py-3 text-on-surface placeholder-transparent transition-colors focus:border-primary focus:ring-0"
                />
                <label
                  htmlFor="password"
                  className="absolute left-0 top-3 cursor-text text-on-surface-variant transition-all peer-placeholder-shown:top-3 peer-placeholder-shown:text-base peer-focus:-top-4 peer-focus:text-xs peer-focus:text-primary"
                >
                  Password
                </label>
              </div>
            </div>

            {error && <p className="text-sm text-error">{error}</p>}

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="font-label-caps w-full rounded bg-primary px-8 py-4 text-center text-xs tracking-widest uppercase text-on-primary shadow-sm transition-colors duration-300 hover:bg-primary-container disabled:opacity-60"
              >
                {isSubmitting ? "Creating Account…" : "Create Account"}
              </button>
            </div>
          </form>

          <div className="border-t border-outline-variant/30 pt-8 text-center">
            <p className="text-sm text-on-surface-variant">
              Already have an account?{" "}
              <Link href="/login" className="text-primary transition-all hover:underline">
                Log in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
