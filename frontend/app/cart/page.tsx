"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ShieldCheck, ShoppingBag, Tag, Trash2, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Field";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { CartSkeleton } from "@/components/ui/Skeleton";
import { cartService } from "@/services/cartService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { toast } from "@/hooks/useToast";
import { ApiError } from "@/types/api-error";
import type { Cart } from "@/types/cart";
import {
  LOW_STOCK_THRESHOLD,
  cartLineId,
  cartLineMaxQuantity,
  cartLineNotice,
  formatMoney,
  withLineQuantity,
  withoutLine,
} from "@/lib/commerce";

export default function CartPage() {
  const queryClient = useQueryClient();
  const email = useAuthStore((state) => state.email);
  const [coupon, setCoupon] = useState("");
  const [message, setMessage] = useState<string>();
  const [announcement, setAnnouncement] = useState("");
  const [lineWarnings, setLineWarnings] = useState<Record<string, string>>({});
  const cart = useQuery({ queryKey: ["cart"], queryFn: cartService.getCart, enabled: Boolean(email) });
  const updateCart = (next: Cart) => queryClient.setQueryData(["cart"], next);
  const setWarning = (lineId: string, text: string | undefined) =>
    setLineWarnings((current) => {
      const rest = Object.fromEntries(Object.entries(current).filter(([key]) => key !== lineId));
      return text ? { ...rest, [lineId]: text } : rest;
    });

  const snapshotCart = async (project: (current: Cart) => Cart) => {
    await queryClient.cancelQueries({ queryKey: ["cart"] });
    const previous = queryClient.getQueryData<Cart>(["cart"]);
    if (previous) queryClient.setQueryData(["cart"], project(previous));
    return { previous };
  };
  const rollback = (previous: Cart | undefined) => {
    if (previous) queryClient.setQueryData(["cart"], previous);
  };
  const lineTitle = (lineId: string) =>
    cart.data?.items.find((line) => cartLineId(line) === lineId)?.title ?? "item";

  const remove = useMutation({
    mutationFn: cartService.removeItem,
    onMutate: (lineId: string) => snapshotCart((current) => withoutLine(current, lineId)),
    onSuccess: (next, lineId) => {
      updateCart(next);
      setWarning(lineId, undefined);
      setAnnouncement(`Removed ${lineTitle(lineId)} from your cart.`);
      toast.info("Item removed from your cart.");
    },
    onError: (err, lineId, context) => {
      rollback(context?.previous);
      const msg = err instanceof ApiError ? err.message : "Could not remove item from cart.";
      setWarning(lineId, msg);
      toast.error(msg, "Cart Error");
      void cart.refetch();
    },
  });
  const quantity = useMutation({
    mutationFn: ({ lineId, value }: { lineId: string; value: number }) =>
      cartService.updateQuantity(lineId, value),
    onMutate: ({ lineId, value }) => snapshotCart((current) => withLineQuantity(current, lineId, value)),
    onSuccess: (next, { lineId, value }) => {
      updateCart(next);
      setWarning(lineId, undefined);
      setAnnouncement(`Quantity of ${lineTitle(lineId)} is now ${value}.`);
    },
    onError: (err, { lineId }, context) => {
      rollback(context?.previous);
      const msg = err instanceof ApiError ? err.message : "Could not update item quantity.";
      setWarning(lineId, msg);
      toast.warning(msg, "Inventory Notice");
      void cart.refetch();
    },
  });
  const applyCoupon = useMutation({
    mutationFn: () => cartService.applyCoupon(coupon.trim()),
    onSuccess: (next) => {
      updateCart(next);
      setMessage("Coupon applied.");
    },
    onError: (error) =>
      setMessage(error instanceof ApiError ? error.message : "Coupon could not be applied."),
  });
  const removeCoupon = useMutation({
    mutationFn: cartService.removeCoupon,
    onSuccess: (next) => {
      updateCart(next);
      setCoupon("");
      setMessage("Coupon removed.");
    },
  });

  if (!email) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title="Sign in to see your cart"
        body="Your saved cart is securely linked to your account."
      >
        <ButtonLink href="/login?next=/cart">Sign in</ButtonLink>
      </EmptyState>
    );
  }
  if (cart.isLoading) return <CartSkeleton />;
  if (cart.isError)
    return (
      <EmptyState icon={ShoppingBag} title="Your cart could not be loaded">
        <Button onClick={() => void cart.refetch()}>Try again</Button>
      </EmptyState>
    );
  if (!cart.data?.items.length) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title="Your cart is empty"
        body="Add something you love and it will appear here."
      >
        <ButtonLink href="/">Continue shopping</ButtonLink>
      </EmptyState>
    );
  }

  const itemCount = cart.data.items.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <main className="container-shell py-8 sm:py-12">
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Shopping bag</p>
          <h1 className="display-title mt-2 text-3xl sm:text-4xl">Your cart</h1>
        </div>
        <p className="text-sm text-ink-500 tabular-nums">
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </p>
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="surface-card rounded-3xl px-4 sm:px-6" aria-label="Cart items">
          <ul className="divide-y divide-teal-500/10 dark:divide-slate-700/30">
            {cart.data.items.map((line) => {
              const lineId = cartLineId(line);
              const warning = lineWarnings[lineId];
              const notice = cartLineNotice(line);
              return (
                <li
                  key={lineId}
                  className="grid grid-cols-[88px_1fr] gap-4 py-5 sm:grid-cols-[120px_1fr] sm:gap-6 sm:py-6"
                >
                  <Link
                    href={`/products/${line.productId}`}
                    className="relative aspect-square overflow-hidden rounded-2xl border border-teal-500/10 bg-canvas-2 dark:border-slate-700/30"
                  >
                    <Image
                      src={line.imageUrl ?? "/placeholder-product.webp"}
                      alt={line.title}
                      fill
                      sizes="120px"
                      className="object-contain p-2"
                    />
                  </Link>
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <Link
                          href={`/products/${line.productId}`}
                          className="font-medium tracking-tight hover:text-brand-700"
                        >
                          {line.title}
                        </Link>
                        <p className="mt-1 text-xs text-ink-500">
                          {line.variantName}
                          {line.sku ? `, SKU ${line.sku}` : ""}
                        </p>
                      </div>
                      <p className="shrink-0 font-semibold tracking-tight tabular-nums">
                        {formatMoney(line.unitPrice * line.quantity)}
                      </p>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-success-500">
                        <ShieldCheck aria-hidden="true" size={13} /> In stock, eligible for marketplace
                        protection
                      </p>
                      {line.stockQuantity != null &&
                        line.stockQuantity > 0 &&
                        line.stockQuantity <= LOW_STOCK_THRESHOLD && (
                          <Badge tone="warn">Only {line.stockQuantity} left</Badge>
                        )}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <QuantityStepper
                        size="sm"
                        value={line.quantity}
                        max={cartLineMaxQuantity(line)}
                        disabled={quantity.isPending}
                        onChange={(value) => quantity.mutate({ lineId, value })}
                      />
                      <button
                        type="button"
                        onClick={() => remove.mutate(lineId)}
                        disabled={remove.isPending}
                        className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-ink-500 hover:bg-red-50 hover:text-danger-500 disabled:opacity-50"
                      >
                        <Trash2 aria-hidden="true" size={15} /> Remove
                      </button>
                    </div>
                    {!warning && notice && <p className="mt-3 text-xs text-ink-500">{notice.message}</p>}
                    {warning && (
                      <p
                        role="alert"
                        className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700"
                      >
                        <AlertTriangle aria-hidden="true" size={14} className="mt-0.5 shrink-0" />
                        {warning}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="surface-card rounded-3xl p-6 lg:sticky lg:top-40">
          <h2 className="text-lg font-semibold tracking-tight">Price details</h2>
          <dl className="mt-5 space-y-3 border-b border-teal-500/10 pb-5 text-sm dark:border-slate-700/30">
            <div className="flex justify-between">
              <dt className="text-ink-700">Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(cart.data.subtotal)}</dd>
            </div>
            {cart.data.discount > 0 && (
              <div className="flex justify-between font-medium text-success-500">
                <dt>Coupon discount</dt>
                <dd className="tabular-nums">-{formatMoney(cart.data.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-ink-700">Shipping</dt>
              <dd className="text-ink-500">Calculated next</dd>
            </div>
          </dl>
          <div className="flex justify-between py-5 text-lg font-semibold tracking-tight">
            <span>Cart total</span>
            <span className="tabular-nums">{formatMoney(cart.data.total)}</span>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyCoupon.mutate();
            }}
            className="border-t border-teal-500/10 py-5 dark:border-slate-700/30"
          >
            <label htmlFor="coupon" className="flex items-center gap-2 text-sm font-medium">
              <Tag aria-hidden="true" size={15} className="text-brand-500" /> Have a coupon?
            </label>
            <div className="mt-3 flex h-11 items-center rounded-full border border-teal-500/20 bg-canvas-2/80 pr-1 focus-within:border-brand-500/60 focus-within:shadow-glow dark:border-slate-700/50">
              <Input
                id="coupon"
                value={coupon}
                onChange={(event) => setCoupon(event.target.value.toUpperCase())}
                placeholder="WELCOME10"
                className="h-full border-0 bg-transparent uppercase hover:border-0 focus:shadow-none focus:ring-0"
              />
              <Button
                type="submit"
                variant="board"
                size="sm"
                disabled={!coupon.trim() || applyCoupon.isPending}
                className="h-9"
              >
                Apply
              </Button>
            </div>
            {cart.data.couponCode && (
              <button
                type="button"
                onClick={() => removeCoupon.mutate()}
                className="mt-2 text-xs font-medium text-brand-700 hover:underline"
              >
                Remove {cart.data.couponCode}
              </button>
            )}
            {message && (
              <p
                role="status"
                className={`mt-2 text-xs font-medium ${applyCoupon.isError ? "text-danger-500" : "text-success-500"}`}
              >
                {message}
              </p>
            )}
          </form>

          <ButtonLink href="/checkout" className="w-full">
            Proceed to checkout
          </ButtonLink>
          <div className="mt-5 grid gap-2 text-xs text-ink-500">
            <p className="flex items-center gap-2">
              <ShieldCheck aria-hidden="true" size={15} className="text-success-500" /> Secure Stripe
              test-mode checkout
            </p>
            <p className="flex items-center gap-2">
              <Truck aria-hidden="true" size={15} className="text-brand-500" /> Standard and express delivery
              available
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
