"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authService } from "@/services/authService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError } from "@/types/api-error";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const auth = await authService.login({ email, password });
      setSession(auth);
      router.push("/");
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
          alt="Handcrafted ceramics"
          className="absolute inset-0 h-full w-full object-cover"
          src="https://lh3.googleusercontent.com/aida-public/AB6AXuCK0rkeKAIajZYmoDcjF7Bkv2qW6tKVcR6p6locxAk0yhmqzxz0rLgNtmKwqn8R3LHb5iAoNx5kdMtQWDFu0LlKLQgWv6kSlx0GE6yy_XPPfzUQGGJZORgi4t_L2D3vHR5oSivVEBt-3ZppM1ihd3qo39lsNLqeONd-NkFa2LbUpNUug7UqwrpoJUJT5WWoSSvtklmh6_HLl29HboMTErAsx7K63nxIIcFQxzP0_siqDTezbVEYLhsFLiYcn19OivIPqxjGjUojug"
        />
        <div className="absolute inset-0 bg-background/10 backdrop-blur-[1px]"></div>
      </div>

      {/* Right Side: Form */}
      <div className="flex w-full flex-col items-center justify-center p-8 md:w-1/2 md:p-16">
        <div className="w-full max-w-sm space-y-10">
          <div className="text-center md:text-left">
            <h1 className="font-display mb-2 text-4xl tracking-tighter text-on-surface">Welcome Back</h1>
            <p className="font-body text-lg text-on-surface-variant">Log in to your account.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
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
                {isSubmitting ? "Logging in…" : "Log in"}
              </button>
            </div>
          </form>

          <div className="border-t border-outline-variant/30 pt-8 text-center">
            <p className="text-sm text-on-surface-variant">
              {"Don't have an account?"}{" "}
              <Link href="/register" className="text-primary transition-all hover:underline">
                Sign up
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
