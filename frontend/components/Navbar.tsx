"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgePercent, Heart, LogOut, Menu, ShoppingBag, Store, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SearchBox } from "@/components/SearchBox";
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
] as const;

const iconButtonClass =
  "grid h-10 w-10 place-items-center rounded-full text-ink-700 hover:bg-brand-50 hover:text-ink-950";
const navLinkClass =
  "rounded-full px-3.5 py-1.5 text-sm font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-700";

export function Navbar() {
  const router = useRouter();
  const queryClient = useQueryClient();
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
    <>
      <div className="bg-board text-white">
        <div className="container-shell flex min-h-8 items-center justify-center gap-3 py-1.5 text-center text-xs font-medium sm:justify-between">
          <p className="flex items-center gap-2">
            <BadgePercent aria-hidden="true" size={14} className="text-accent-400" />
            WELCOME10 takes 10% off your first $25+ order
          </p>
          <p className="hidden text-slate-300 sm:block">Free standard shipping over $50</p>
        </div>
      </div>

      <header className="pointer-events-none sticky top-0 z-50 pt-3">
        <div className="container-shell pointer-events-auto">
          <div className="frost glass-strong rounded-2xl shadow-card">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:px-4 lg:flex-nowrap lg:gap-5">
              <button
                type="button"
                aria-label="Toggle categories"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
                className={`${iconButtonClass} shrink-0 lg:hidden`}
              >
                {menuOpen ? <X aria-hidden="true" size={19} /> : <Menu aria-hidden="true" size={19} />}
              </button>

              <Link
                href="/"
                className="group flex shrink-0 items-center gap-2.5"
                aria-label="MarketSquare home"
              >
                <span
                  aria-hidden="true"
                  className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-base font-semibold text-on-primary shadow-glow transition-transform duration-300 ease-out group-hover:scale-105"
                >
                  M
                </span>
                <span className="display-title text-xl sm:text-2xl">MarketSquare</span>
              </Link>

              <SearchBox />

              <nav aria-label="Account navigation" className="ml-auto flex shrink-0 items-center gap-1">
                <ThemeToggle />
                <Link
                  href={email ? "/account" : "/login"}
                  aria-label={email ? "Account" : "Sign in"}
                  className="flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-ink-700 hover:bg-brand-50 hover:text-ink-950"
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
                    className={`${iconButtonClass} disabled:opacity-50`}
                  >
                    <LogOut aria-hidden="true" size={18} />
                  </button>
                )}
                <Link href="/wishlist" aria-label="Wishlist" className={iconButtonClass}>
                  <Heart aria-hidden="true" size={19} />
                </Link>
                <Link
                  href="/cart"
                  aria-label={`Cart with ${cartCount} items`}
                  className="relative ml-1 flex h-10 items-center gap-2 rounded-full bg-primary px-3.5 text-on-primary hover:bg-primary-hover hover:shadow-glow sm:px-4"
                >
                  <ShoppingBag aria-hidden="true" size={18} />
                  <span className="hidden text-sm font-medium sm:inline">Cart</span>
                  {cartCount > 0 && (
                    <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent-400 px-1 text-[11px] font-semibold text-on-accent ring-2 ring-surface">
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  )}
                </Link>
              </nav>
            </div>

            <div
              className={`${menuOpen ? "block" : "hidden"} border-t border-teal-500/10 lg:block dark:border-slate-700/30`}
            >
              <div className="flex flex-col items-start gap-1 px-2 py-2 lg:h-12 lg:flex-row lg:items-center lg:px-4 lg:py-0">
                <Link
                  href="/#categories"
                  onClick={() => setMenuOpen(false)}
                  className={`${navLinkClass} flex items-center gap-2 text-brand-700`}
                >
                  <Menu aria-hidden="true" size={15} /> Shop all
                </Link>
                {categoryLinks.map((category) => (
                  <Link
                    key={category.slug}
                    href={`/?category=${category.slug}#catalog`}
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    {category.label}
                  </Link>
                ))}
                <Link href="/#catalog" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  New arrivals
                </Link>
                <Link href="/stores" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  Storefronts
                </Link>
                {!canAccessAdmin && (
                  <Link
                    href={role === "SELLER" ? "/seller/dashboard" : "/register"}
                    className={`${navLinkClass} flex items-center gap-2 text-brand-700 lg:ml-auto`}
                  >
                    <Store aria-hidden="true" size={16} />
                    {role === "SELLER" ? "Seller center" : "Sell on MarketSquare"}
                  </Link>
                )}
                {canAccessAdmin && (
                  <div className="flex flex-col gap-1 lg:ml-auto lg:flex-row">
                    <Link href="/admin" className={`${navLinkClass} text-brand-700`}>
                      Operations
                    </Link>
                    {canManagePlatform && (
                      <Link
                        href="/platform"
                        className="rounded-full bg-board px-3.5 py-1.5 text-sm font-medium text-white hover:opacity-90"
                      >
                        Platform control
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
          {signOutError && (
            <p
              role="alert"
              className="glass-strong mt-2 rounded-full px-4 py-2 text-center text-xs font-medium text-danger-500"
            >
              Sign out failed. Please try again.
            </p>
          )}
        </div>
      </header>
    </>
  );
}
