"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgePercent,
  Heart,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  Store,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuthStore } from "@/hooks/useAuthStore";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";
import { cartItemCount } from "@/lib/commerce";
import { authService } from "@/services/authService";
import { cartService } from "@/services/cartService";

const categoryLinks = [
  { label: "Home & Living", slug: "home-living" },
  { label: "Jewelry", slug: "jewelry-accessories" },
  { label: "Art & Collectibles", slug: "art-collectibles" },
  { label: "Craft Supplies", slug: "craft-supplies" },
];

export function Navbar() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const { email, role, permissions } = useAuthStore();
  const canAccessAdmin = hasStaffPermission(permissions, staffPermissions.adminAccess);
  const canManagePlatform = hasStaffPermission(permissions, staffPermissions.administratorsManage);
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
    <header className="sticky top-0 z-50 border-b border-line bg-surface/95 shadow-[0_8px_30px_rgb(23_34_28/6%)] backdrop-blur-xl">
      <div className="bg-ink-950 text-white">
        <div className="container-shell flex min-h-8 items-center justify-center gap-3 py-1.5 text-center text-[11px] font-bold tracking-wide sm:justify-between">
          <p className="flex items-center gap-2">
            <BadgePercent aria-hidden="true" size={14} className="text-accent-400" />
            WELCOME10 takes 10% off your first $25+ order
          </p>
          <p className="hidden text-stone-300 sm:block">Free standard shipping over $50</p>
        </div>
      </div>

      <div className="container-shell flex flex-wrap items-center gap-3 py-3 lg:flex-nowrap lg:gap-6">
        <button
          type="button"
          aria-label="Toggle categories"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-white hover:border-brand-500 lg:hidden"
        >
          {menuOpen ? <X aria-hidden="true" size={19} /> : <Menu aria-hidden="true" size={19} />}
        </button>

        <Link href="/" className="group flex shrink-0 items-center gap-2" aria-label="MarketSquare home">
          <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-accent-400 text-lg font-black text-ink-950 transition-transform group-hover:-rotate-3">
            M
          </span>
          <span className="display-title text-xl leading-none sm:text-2xl">
            Market<span className="text-brand-600">Square</span>
          </span>
        </Link>

        <form
          onSubmit={submitSearch}
          role="search"
          className="order-3 flex w-full overflow-hidden rounded-2xl border border-line bg-canvas focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100 lg:order-none lg:flex-1"
        >
          <label htmlFor="site-search" className="sr-only">
            Search products
          </label>
          <Search aria-hidden="true" className="ml-4 self-center text-ink-500" size={19} />
          <input
            id="site-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search lamps, prints, jewelry, craft kits…"
            className="h-12 min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-ink-950 outline-none placeholder:text-ink-500"
          />
          <button
            type="submit"
            className="m-1.5 rounded-xl bg-brand-600 px-4 text-xs font-black text-white hover:bg-brand-700 sm:px-5"
          >
            Search
          </button>
        </form>

        <nav aria-label="Account navigation" className="ml-auto flex shrink-0 items-center gap-1.5">
          <ThemeToggle />
          <Link
            href={email ? "/account" : "/login"}
            className="flex h-10 items-center gap-2 rounded-full border border-transparent px-2.5 text-sm font-bold hover:border-line hover:bg-white sm:px-3"
          >
            <UserRound aria-hidden="true" size={19} />
            <span className="hidden xl:inline">{email ? "Account" : "Sign in"}</span>
          </Link>
          {email && (
            <button
              type="button"
              aria-label="Sign out"
              disabled={signingOut}
              onClick={() => void signOut()}
              className="grid h-10 w-10 place-items-center rounded-full hover:bg-white disabled:opacity-50"
            >
              <LogOut aria-hidden="true" size={18} />
            </button>
          )}
          <Link
            href="/wishlist"
            aria-label="Wishlist"
            className="grid h-10 w-10 place-items-center rounded-full hover:bg-white"
          >
            <Heart aria-hidden="true" size={20} />
          </Link>
          <Link
            href="/cart"
            aria-label={`Cart with ${cartCount} items`}
            className="relative flex h-10 items-center gap-2 rounded-full bg-brand-600 px-3 text-white hover:bg-brand-700 sm:px-4"
          >
            <ShoppingBag aria-hidden="true" size={19} />
            <span className="hidden text-sm font-black sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-accent-400 px-1 text-[10px] font-black text-ink-950 ring-2 ring-surface">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
        </nav>
      </div>

      <div className={`${menuOpen ? "block" : "hidden"} border-t border-line lg:block`}>
        <div className="container-shell flex flex-col items-start gap-1 py-2 text-sm lg:h-11 lg:flex-row lg:items-center lg:gap-1 lg:py-0">
          <Link
            href="/#categories"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-2 rounded-full px-3 py-2 font-black text-brand-700 hover:bg-brand-50"
          >
            <Menu aria-hidden="true" size={16} /> Shop all
          </Link>
          {categoryLinks.map((category) => (
            <Link
              key={category.slug}
              href={`/?category=${category.slug}#catalog`}
              onClick={() => setMenuOpen(false)}
              className="rounded-full px-3 py-2 font-semibold text-ink-700 hover:bg-brand-50 hover:text-brand-700"
            >
              {category.label}
            </Link>
          ))}
          <Link
            href="/#catalog"
            onClick={() => setMenuOpen(false)}
            className="rounded-full px-3 py-2 font-semibold text-ink-700 hover:bg-brand-50 hover:text-brand-700"
          >
            New arrivals
          </Link>
          <Link
            href="/stores"
            onClick={() => setMenuOpen(false)}
            className="rounded-full px-3 py-2 font-semibold text-ink-700 hover:bg-brand-50 hover:text-brand-700"
          >
            Storefronts
          </Link>
          {!canAccessAdmin && (
            <Link
              href={role === "SELLER" ? "/seller/dashboard" : "/register"}
              className="flex items-center gap-2 rounded-full px-3 py-2 font-bold text-brand-700 hover:bg-brand-50 lg:ml-auto"
            >
              <Store aria-hidden="true" size={17} />
              {role === "SELLER" ? "Seller center" : "Sell on MarketSquare"}
            </Link>
          )}
          {canAccessAdmin && (
            <div className="flex flex-col gap-1 lg:ml-auto lg:flex-row">
              <Link href="/admin" className="rounded-full px-3 py-2 font-black text-brand-700">
                Operations
              </Link>
              {canManagePlatform && (
                <Link href="/platform" className="rounded-full bg-ink-950 px-3 py-2 font-black text-white">
                  Platform control
                </Link>
              )}
            </div>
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
