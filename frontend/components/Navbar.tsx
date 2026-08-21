"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, LogOut, Menu, Search, ShoppingCart, Store, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuthStore } from "@/hooks/useAuthStore";
import { cartService } from "@/services/cartService";
import { authService } from "@/services/authService";
import { cartItemCount } from "@/lib/commerce";

const categories = ["Electronics", "Fashion", "Home", "Beauty", "Sports", "Books"];

export function Navbar() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const { email, role } = useAuthStore();
  const clearSession = useAuthStore((state) => state.clearSession);
  const { data: cart } = useQuery({
    queryKey: ["cart"],
    queryFn: cartService.getCart,
    enabled: Boolean(email),
  });
  const cartCount = cartItemCount(cart);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const next = new URLSearchParams();
    if (query.trim()) next.set("q", query.trim());
    router.push(`/?${next.toString()}`);
  }

  async function signOut() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      await authService.logout();
      clearSession();
      queryClient.clear();
      router.replace("/");
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 shadow-sm">
      <div className="bg-ink-950 py-2 text-center text-xs font-medium text-white">
        Free standard shipping over $50 · Easy 30-day returns
      </div>
      <div className="bg-brand-600 text-white">
        <div className="container-shell flex h-[72px] items-center gap-3 lg:gap-6">
          <button
            type="button"
            aria-label="Toggle categories"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-md p-2 hover:bg-white/10 lg:hidden"
          >
            <Menu aria-hidden="true" />
          </button>
          <Link href="/" className="shrink-0 text-xl font-black tracking-tight sm:text-2xl">
            Market<span className="text-accent-400">Square</span>
          </Link>
          <form
            onSubmit={submitSearch}
            role="search"
            className="order-last flex w-full basis-full sm:order-none sm:basis-auto"
          >
            <label htmlFor="site-search" className="sr-only">
              Search products
            </label>
            <input
              id="site-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products, brands and categories"
              className="h-11 min-w-0 flex-1 rounded-l-md border-0 bg-white px-4 text-sm text-ink-950 placeholder:text-ink-500 focus:ring-0"
            />
            <button
              type="submit"
              className="grid h-11 w-12 place-items-center rounded-r-md bg-accent-400 text-ink-950 hover:bg-accent-500"
            >
              <Search aria-hidden="true" size={20} />
              <span className="sr-only">Search</span>
            </button>
          </form>
          <nav aria-label="Account navigation" className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <Link
              href={email ? "/orders" : "/login"}
              className="hidden rounded-md px-3 py-2 text-sm font-semibold hover:bg-white/10 md:flex md:items-center md:gap-2"
            >
              <UserRound aria-hidden="true" size={20} />
              <span>{email ? "Account" : "Sign in"}</span>
            </Link>
            {email && (
              <button
                type="button"
                aria-label="Sign out"
                disabled={signingOut}
                onClick={() => void signOut()}
                className="rounded-md p-2 hover:bg-white/10 disabled:opacity-50"
              >
                <LogOut aria-hidden="true" size={20} />
              </button>
            )}
            <Link href="/wishlist" aria-label="Wishlist" className="rounded-md p-2 hover:bg-white/10">
              <Heart aria-hidden="true" size={21} />
            </Link>
            <Link
              href="/cart"
              aria-label={`Cart with ${cartCount} items`}
              className="relative rounded-md p-2 hover:bg-white/10"
            >
              <ShoppingCart aria-hidden="true" size={22} />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-accent-400 px-1 text-[10px] font-black text-ink-950">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>
          </nav>
        </div>
      </div>
      <div className={`${menuOpen ? "block" : "hidden"} border-b border-line bg-white lg:block`}>
        <div className="container-shell flex flex-col items-start gap-1 py-2 text-sm lg:h-11 lg:flex-row lg:items-center lg:gap-7 lg:py-0">
          <Link href="/" className="flex items-center gap-2 px-2 py-2 font-bold text-brand-700">
            <Menu aria-hidden="true" size={17} /> All categories
          </Link>
          {categories.map((category) => (
            <Link
              key={category}
              href={`/?q=${encodeURIComponent(category)}`}
              className="px-2 py-2 font-medium text-ink-700 hover:text-brand-600"
            >
              {category}
            </Link>
          ))}
          {role !== "ADMIN" && (
            <Link
              href={role === "SELLER" ? "/seller/dashboard" : "/register"}
              className="flex items-center gap-2 px-2 py-2 font-semibold text-ink-700 lg:ml-auto"
            >
              <Store aria-hidden="true" size={17} />{" "}
              {role === "SELLER" ? "Seller center" : "Sell on MarketSquare"}
            </Link>
          )}
          {role === "ADMIN" && (
            <Link href="/admin" className="px-2 py-2 font-bold text-brand-700 lg:ml-auto">
              Admin console
            </Link>
          )}
        </div>
      </div>
      {signOutError && (
        <p role="alert" className="bg-red-50 px-4 py-2 text-center text-xs font-semibold text-danger-500">
          Sign out failed. Please try again.
        </p>
      )}
    </header>
  );
}
