"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  MapPin,
  PackageCheck,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { AddressForm } from "@/components/account/AddressForm";
import { addressService } from "@/services/addressService";
import { cartService } from "@/services/cartService";
import { orderService } from "@/services/orderService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { toast } from "@/hooks/useToast";
import { ApiError } from "@/types/api-error";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useSessionState } from "@/hooks/useSessionState";
import {
  clampCheckoutStep,
  isCheckoutStep,
  isShippingMethod,
  type CheckoutStep,
  type ShippingMethod,
} from "@/lib/checkout";
import { estimatedShippingFee, formatMoney } from "@/lib/commerce";

const isString = (value: unknown): value is string => typeof value === "string";

const STANDARD_SHIPPING_FEE = 5.99;
const EXPRESS_SHIPPING_FEE = 14.99;
const FREE_SHIPPING_THRESHOLD = 50;

const steps = [
  { label: "Delivery", icon: MapPin },
  { label: "Shipping", icon: PackageCheck },
  { label: "Review", icon: CreditCard },
] as const;

const optionClass = (selected: boolean) =>
  `flex cursor-pointer gap-3 rounded-2xl border p-4 ${
    selected
      ? "border-brand-500 bg-brand-50 shadow-glow"
      : "border-teal-500/15 bg-canvas-2/50 hover:border-brand-500/40 dark:border-slate-700/40"
  }`;

function CenteredMessage({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="container-shell py-24 text-center">
      <h1 className="display-title text-3xl">{title}</h1>
      {body && <p className="mt-2 text-sm text-ink-500">{body}</p>}
      <div className="mt-6">{children}</div>
    </main>
  );
}

function Progress({ current, onSelect }: { current: number; onSelect: (index: number) => void }) {
  return (
    <ol aria-label="Checkout progress" className="mb-8 flex items-center">
      {steps.map(({ label, icon: Icon }, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={label} className="flex flex-1 items-center last:flex-none">
            <button
              type="button"
              disabled={!done}
              onClick={() => onSelect(index)}
              aria-current={active ? "step" : undefined}
              className="group flex items-center gap-3 disabled:cursor-default"
            >
              <span
                className={`grid h-9 w-9 place-items-center rounded-full border text-sm font-semibold ${
                  done
                    ? "border-transparent bg-primary text-on-primary"
                    : active
                      ? "border-brand-500 bg-brand-50 text-brand-700 shadow-glow"
                      : "border-teal-500/20 text-ink-500 dark:border-slate-700/50"
                }`}
              >
                {done ? <Check aria-hidden="true" size={16} /> : <Icon aria-hidden="true" size={16} />}
              </span>
              <span className={`hidden text-sm sm:block ${active ? "font-semibold" : "text-ink-500"}`}>
                {label}
              </span>
            </button>
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={`mx-3 h-px flex-1 ${done ? "bg-primary" : "bg-teal-500/15 dark:bg-slate-700/50"}`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default function CheckoutPage() {
  const email = useAuthStore((state) => state.email);
  const queryClient = useQueryClient();
  const [storedStep, setStoredStep, clearStep] = useSessionState<CheckoutStep>(
    "checkout:step",
    0,
    isCheckoutStep,
  );
  const [selectedAddressId, setSelectedAddressId, clearAddress] = useSessionState(
    "checkout:address",
    "",
    isString,
  );
  const [shippingMethod, setShippingMethod, clearShipping] = useSessionState<ShippingMethod>(
    "checkout:shipping",
    "STANDARD",
    isShippingMethod,
  );
  const step = clampCheckoutStep(storedStep, { addressId: selectedAddressId });
  const setStep = (next: number) => setStoredStep(next as CheckoutStep);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const cart = useQuery({ queryKey: ["cart"], queryFn: cartService.getCart, enabled: Boolean(email) });
  const addresses = useQuery({
    queryKey: ["addresses"],
    queryFn: addressService.list,
    enabled: Boolean(email),
  });

  useEffect(() => {
    const list = addresses.data;
    if (!list?.length) return;
    if (!selectedAddressId || !list.some((address) => address.id === selectedAddressId)) {
      setSelectedAddressId(list.find((address) => address.defaultAddress)?.id ?? list[0]!.id);
    }
  }, [addresses.data, selectedAddressId, setSelectedAddressId]);

  const createAddress = useMutation({
    mutationFn: addressService.create,
    onSuccess: (created) => {
      queryClient.setQueryData(["addresses"], [...(addresses.data ?? []), created]);
      setSelectedAddressId(created.id);
      setShowAddressForm(false);
      toast.success("Delivery address saved.", "Address Added");
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.details?.length
            ? err.details.join("; ")
            : err.message
          : "Could not save address.";
      toast.error(msg, "Validation Error");
    },
  });
  const checkout = useMutation({
    mutationFn: () => orderService.checkout({ addressId: selectedAddressId, shippingMethod }),
    onSuccess: (order) => {
      void queryClient.invalidateQueries({ queryKey: ["cart"] });
      clearStep();
      clearAddress();
      clearShipping();
      window.location.assign(order.checkoutUrl ?? `/orders?placed=${order.id}`);
    },
    onError: (cause) => {
      if (cause instanceof ApiError && cause.code === "CART_PRICE_CHANGED") {
        void queryClient.invalidateQueries({ queryKey: ["cart"] });
      }
    },
  });

  if (!email)
    return (
      <CenteredMessage
        title="Sign in to check out"
        body="Your address and order stay connected to your account."
      >
        <ButtonLink href="/login?next=/checkout">Sign in</ButtonLink>
      </CenteredMessage>
    );
  if (cart.isLoading || addresses.isLoading)
    return (
      <main className="container-shell py-10">
        <Skeleton className="h-[600px] rounded-3xl" />
      </main>
    );
  if (!cart.data?.items.length)
    return (
      <CenteredMessage title="There is nothing to check out">
        <Link href="/" className="text-sm font-medium text-brand-700 underline underline-offset-4">
          Browse products
        </Link>
      </CenteredMessage>
    );

  const shippingFee = estimatedShippingFee(cart.data.total, shippingMethod);
  const selectedAddress = addresses.data?.find((address) => address.id === selectedAddressId);
  const standardLabel =
    cart.data.total >= FREE_SHIPPING_THRESHOLD ? "Free" : formatMoney(STANDARD_SHIPPING_FEE);

  return (
    <main className="container-shell py-8 sm:py-12">
      <div className="mb-8">
        <p className="eyebrow">Secure checkout</p>
        <h1 className="display-title mt-2 text-3xl sm:text-4xl">Delivery and payment</h1>
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          <Progress current={step} onSelect={setStep} />

          {step === 0 && (
            <section className="surface-card rounded-3xl p-6 sm:p-8" aria-labelledby="step-delivery">
              <h2 id="step-delivery" className="text-lg font-semibold tracking-tight">
                Delivery address
              </h2>
              <p className="mt-1 text-sm text-ink-500">Choose where this order should arrive.</p>
              {addresses.isError && (
                <p role="alert" className="mt-4 text-sm font-medium text-danger-500">
                  Addresses could not be loaded. Try refreshing this page.
                </p>
              )}
              <div className="mt-6 grid gap-3">
                {addresses.data?.map((address) => (
                  <label key={address.id} className={optionClass(selectedAddressId === address.id)}>
                    <input
                      type="radio"
                      name="address"
                      checked={selectedAddressId === address.id}
                      onChange={() => setSelectedAddressId(address.id)}
                      className="mt-1 accent-brand-600"
                    />
                    <span className="text-sm">
                      <span className="font-semibold">
                        {address.label}, {address.fullName}
                      </span>
                      {address.defaultAddress && (
                        <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-brand-700 uppercase">
                          Default
                        </span>
                      )}
                      <span className="mt-1 block leading-6 text-ink-700">
                        {address.lineOne}
                        {address.lineTwo ? `, ${address.lineTwo}` : ""}
                        <br />
                        {address.city}, {address.region} {address.postalCode}, {address.countryCode}
                        <br />
                        {address.phone}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowAddressForm((value) => !value)}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
              >
                {!showAddressForm && <Plus aria-hidden="true" size={15} />}
                {showAddressForm ? "Cancel" : "Add a new address"}
              </button>
              {showAddressForm && (
                <div className="mt-4">
                  <AddressForm
                    onSubmit={(payload) => createAddress.mutate(payload)}
                    busy={createAddress.isPending}
                    error={
                      createAddress.isError
                        ? createAddress.error instanceof ApiError
                          ? createAddress.error.message
                          : "Address could not be saved."
                        : undefined
                    }
                    submitLabel="Save and use address"
                  />
                </div>
              )}
              <div className="mt-8 flex justify-end">
                <Button disabled={!selectedAddressId} onClick={() => setStep(1)}>
                  Continue to shipping <ArrowRight aria-hidden="true" size={16} />
                </Button>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="surface-card rounded-3xl p-6 sm:p-8" aria-labelledby="step-shipping">
              <h2 id="step-shipping" className="text-lg font-semibold tracking-tight">
                Shipping method
              </h2>
              <p className="mt-1 text-sm text-ink-500">Pick the speed that suits you.</p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <label className={optionClass(shippingMethod === "STANDARD")}>
                  <input
                    type="radio"
                    name="shipping"
                    checked={shippingMethod === "STANDARD"}
                    onChange={() => setShippingMethod("STANDARD")}
                    className="mt-1 accent-brand-600"
                  />
                  <span>
                    <span className="font-semibold">Standard</span>
                    <span className="mt-1 block text-sm text-ink-500">
                      3-7 business days, {standardLabel}
                    </span>
                  </span>
                </label>
                <label className={optionClass(shippingMethod === "EXPRESS")}>
                  <input
                    type="radio"
                    name="shipping"
                    checked={shippingMethod === "EXPRESS"}
                    onChange={() => setShippingMethod("EXPRESS")}
                    className="mt-1 accent-brand-600"
                  />
                  <span>
                    <span className="font-semibold">Express</span>
                    <span className="mt-1 block text-sm text-ink-500">
                      1-2 business days, {formatMoney(EXPRESS_SHIPPING_FEE)}
                    </span>
                  </span>
                </label>
              </div>
              <div className="mt-8 flex justify-between gap-3">
                <Button variant="ghost" onClick={() => setStep(0)}>
                  <ArrowLeft aria-hidden="true" size={16} /> Back
                </Button>
                <Button onClick={() => setStep(2)}>
                  Review order <ArrowRight aria-hidden="true" size={16} />
                </Button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="surface-card rounded-3xl p-6 sm:p-8" aria-labelledby="step-review">
              <h2 id="step-review" className="text-lg font-semibold tracking-tight">
                Review and pay
              </h2>
              <dl className="mt-6 divide-y divide-teal-500/10 text-sm dark:divide-slate-700/30">
                <div className="flex items-start justify-between gap-4 pb-4">
                  <div>
                    <dt className="text-xs font-semibold tracking-wider text-ink-500 uppercase">
                      Deliver to
                    </dt>
                    <dd className="mt-1 leading-6">
                      {selectedAddress ? (
                        <>
                          {selectedAddress.fullName}
                          <br />
                          {selectedAddress.lineOne}
                          {selectedAddress.lineTwo ? `, ${selectedAddress.lineTwo}` : ""}
                          <br />
                          {selectedAddress.city}, {selectedAddress.region} {selectedAddress.postalCode},{" "}
                          {selectedAddress.countryCode}
                        </>
                      ) : (
                        "No address selected"
                      )}
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(0)}
                    className="text-xs font-medium text-brand-700 hover:underline"
                  >
                    Change
                  </button>
                </div>
                <div className="flex items-start justify-between gap-4 pt-4">
                  <div>
                    <dt className="text-xs font-semibold tracking-wider text-ink-500 uppercase">Shipping</dt>
                    <dd className="mt-1">
                      {shippingMethod === "EXPRESS"
                        ? "Express, 1-2 business days"
                        : "Standard, 3-7 business days"}
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-medium text-brand-700 hover:underline"
                  >
                    Change
                  </button>
                </div>
              </dl>
              {checkout.isError && (
                <p role="alert" className="mt-5 text-sm font-medium text-danger-500">
                  {checkout.error instanceof ApiError
                    ? checkout.error.message
                    : "Checkout could not be started."}
                </p>
              )}
              <div className="mt-8 flex justify-between gap-3">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft aria-hidden="true" size={16} /> Back
                </Button>
                <Button disabled={!selectedAddressId || checkout.isPending} onClick={() => checkout.mutate()}>
                  <CreditCard aria-hidden="true" size={17} />
                  {checkout.isPending ? "Opening Stripe" : "Continue to payment"}
                </Button>
              </div>
              <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-ink-500">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 shrink-0 text-success-500" size={14} />
                You will review and pay on the secure, test-mode Stripe hosted checkout.
              </p>
            </section>
          )}
        </div>

        <aside className="surface-card rounded-3xl p-6 lg:sticky lg:top-40" aria-label="Order summary">
          <h2 className="text-lg font-semibold tracking-tight">Order summary</h2>
          <ul className="mt-4 max-h-56 space-y-3 overflow-auto border-b border-teal-500/10 pb-4 text-sm dark:border-slate-700/30">
            {cart.data.items.map((line) => (
              <li key={line.variantId ?? line.productId} className="flex justify-between gap-3">
                <span className="line-clamp-2">
                  {line.quantity} x {line.title} <span className="text-ink-500">({line.variantName})</span>
                </span>
                <span className="shrink-0 font-medium tabular-nums">
                  {formatMoney(line.unitPrice * line.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-700">Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(cart.data.subtotal)}</dd>
            </div>
            {cart.data.discount > 0 && (
              <div className="flex justify-between font-medium text-success-500">
                <dt>Discount</dt>
                <dd className="tabular-nums">-{formatMoney(cart.data.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-ink-700">Shipping</dt>
              <dd className="tabular-nums">{shippingFee ? formatMoney(shippingFee) : "Free"}</dd>
            </div>
            <div className="flex justify-between border-t border-teal-500/10 pt-4 text-lg font-semibold tracking-tight dark:border-slate-700/30">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatMoney(cart.data.total + shippingFee)}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </main>
  );
}
