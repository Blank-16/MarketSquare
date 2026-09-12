"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgePercent, Heart, LogOut, Menu, Search, ShoppingBag, Store, UserRound, X } from "lucide-react";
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
    <header className="sticky top-0 z-50 border-b border-line bg-surface/95 backdrop-blur-xl">
      <div className="bg-board text-white">
        <div className="container-shell flex min-h-8 items-center justify-center gap-3 py-1.5 text-center text-xs font-medium sm:justify-between">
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
          className="grid h-10 w-10 shrink-0 place-items-center rounded border border-line bg-surface hover:border-brand-500 lg:hidden"
        >
          {menuOpen ? <X aria-hidden="true" size={19} /> : <Menu aria-hidden="true" size={19} />}
        </button>

        <Link href="/" className="group flex shrink-0 items-center gap-2" aria-label="MarketSquare home">
          <span
            aria-hidden="true"
            className="price-tag h-9 pr-3 pl-6 text-xl transition-transform group-hover:-rotate-6"
          >
            M
          </span>
          <span className="display-title text-2xl sm:text-3xl">MarketSquare</span>
        </Link>

        <form
          onSubmit={submitSearch}
          role="search"
          className="order-3 flex w-full overflow-hidden rounded border border-ink-950/30 bg-surface focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-100 lg:order-none lg:flex-1"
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
            className="m-1 rounded-sm bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-deep sm:px-5"
          >
            Search
          </button>
        </form>

        <nav aria-label="Account navigation" className="ml-auto flex shrink-0 items-center gap-1.5">
          <ThemeToggle />
          <Link
            href={email ? "/account" : "/login"}
            className="flex h-10 items-center gap-2 rounded border border-transparent px-2.5 text-sm font-bold hover:border-line hover:bg-surface sm:px-3"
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
              className="grid h-10 w-10 place-items-center rounded hover:bg-surface disabled:opacity-50"
            >
              <LogOut aria-hidden="true" size={18} />
            </button>
          )}
          <Link
            href="/wishlist"
            aria-label="Wishlist"
            className="grid h-10 w-10 place-items-center rounded hover:bg-surface"
          >
            <Heart aria-hidden="true" size={20} />
          </Link>
          <Link
            href="/cart"
            aria-label={`Cart with ${cartCount} items`}
            className="relative flex h-10 items-center gap-2 rounded bg-brand-600 px-3 text-white hover:bg-brand-deep sm:px-4"
          >
            <ShoppingBag aria-hidden="true" size={19} />
            <span className="hidden text-sm font-semibold sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 grid min-h-5 min-w-5 place-items-center rounded bg-accent-400 px-1 text-[11px] font-bold text-on-accent ring-2 ring-surface">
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
            className="flex items-center gap-2 rounded px-3 py-2 font-semibold text-brand-700 hover:bg-brand-50"
          >
            <Menu aria-hidden="true" size={16} /> Shop all
          </Link>
          {categoryLinks.map((category) => (
            <Link
              key={category.slug}
              href={`/?category=${category.slug}#catalog`}
              onClick={() => setMenuOpen(false)}
              className="rounded px-3 py-2 font-semibold text-ink-700 hover:bg-brand-50 hover:text-brand-700"
            >
              {category.label}
            </Link>
          ))}
          <Link
            href="/#catalog"
            onClick={() => setMenuOpen(false)}
            className="rounded px-3 py-2 font-semibold text-ink-700 hover:bg-brand-50 hover:text-brand-700"
          >
            New arrivals
          </Link>
          <Link
            href="/stores"
            onClick={() => setMenuOpen(false)}
            className="rounded px-3 py-2 font-semibold text-ink-700 hover:bg-brand-50 hover:text-brand-700"
          >
            Storefronts
          </Link>
          {!canAccessAdmin && (
            <Link
              href={role === "SELLER" ? "/seller/dashboard" : "/register"}
              className="flex items-center gap-2 rounded px-3 py-2 font-bold text-brand-700 hover:bg-brand-50 lg:ml-auto"
            >
              <Store aria-hidden="true" size={17} />
              {role === "SELLER" ? "Seller center" : "Sell on MarketSquare"}
            </Link>
          )}
          {canAccessAdmin && (
            <div className="flex flex-col gap-1 lg:ml-auto lg:flex-row">
              <Link href="/admin" className="rounded px-3 py-2 font-semibold text-brand-700">
                Operations
              </Link>
              {canManagePlatform && (
                <Link href="/platform" className="rounded bg-board px-3 py-2 font-semibold text-white">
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
