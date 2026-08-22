"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CreditCard, MapPin, PackageCheck } from "lucide-react";
import Link from "next/link";
import { addressService } from "@/services/addressService";
import { cartService } from "@/services/cartService";
import { orderService } from "@/services/orderService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError } from "@/types/api-error";
import type { AddressPayload } from "@/types/address";
import type { CheckoutPayload } from "@/types/order";
import { estimatedShippingFee } from "@/lib/commerce";

const emptyAddress: AddressPayload = {
  label: "Home",
  fullName: "",
  lineOne: "",
  lineTwo: null,
  city: "",
  region: "",
  postalCode: "",
  countryCode: "US",
  phone: "",
  defaultAddress: true,
};

function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

export default function CheckoutPage() {
  const email = useAuthStore((state) => state.email);
  const queryClient = useQueryClient();
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [shippingMethod, setShippingMethod] = useState<CheckoutPayload["shippingMethod"]>("STANDARD");
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [form, setForm] = useState<AddressPayload>(emptyAddress);
  const cart = useQuery({ queryKey: ["cart"], queryFn: cartService.getCart, enabled: Boolean(email) });
  const addresses = useQuery({
    queryKey: ["addresses"],
    queryFn: addressService.list,
    enabled: Boolean(email),
  });

  useEffect(() => {
    if (!selectedAddressId && addresses.data?.length) {
      setSelectedAddressId(
        addresses.data.find((address) => address.defaultAddress)?.id ?? addresses.data[0]!.id,
      );
    }
  }, [addresses.data, selectedAddressId]);

  const createAddress = useMutation({
    mutationFn: () =>
      addressService.create({
        ...form,
        countryCode: form.countryCode.toUpperCase(),
        lineTwo: form.lineTwo || null,
      }),
    onSuccess: (created) => {
      queryClient.setQueryData(["addresses"], [...(addresses.data ?? []), created]);
      setSelectedAddressId(created.id);
      setShowAddressForm(false);
      setForm(emptyAddress);
    },
  });
  const checkout = useMutation({
    mutationFn: () => orderService.checkout({ addressId: selectedAddressId, shippingMethod }),
    onSuccess: (order) => {
      void queryClient.invalidateQueries({ queryKey: ["cart"] });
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
      <main className="container-shell py-20 text-center">
        <h1 className="text-2xl font-black">Sign in to check out</h1>
        <p className="mt-2 text-sm text-ink-500">Your address and order stay connected to your account.</p>
        <Link
          href="/login?next=/checkout"
          className="mt-6 inline-flex rounded-md bg-brand-600 px-6 py-3 font-bold text-white"
        >
          Sign in
        </Link>
      </main>
    );
  if (cart.isLoading || addresses.isLoading)
    return (
      <main className="container-shell py-10">
        <div className="h-[600px] animate-pulse rounded-xl bg-slate-200" />
      </main>
    );
  if (!cart.data?.items.length)
    return (
      <main className="container-shell py-20 text-center">
        <h1 className="text-2xl font-black">There is nothing to check out</h1>
        <Link href="/" className="mt-5 inline-block font-bold text-brand-600">
          Browse products
        </Link>
      </main>
    );

  const shippingFee = estimatedShippingFee(cart.data.total, shippingMethod);

  return (
    <main className="container-shell py-8">
      <div className="mb-6">
        <p className="text-xs font-bold tracking-widest text-brand-600 uppercase">Secure checkout</p>
        <h1 className="mt-1 text-3xl font-black">Delivery and payment</h1>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <section className="surface-card rounded-xl p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-brand-600">
                <MapPin aria-hidden="true" size={19} />
              </span>
              <div>
                <p className="text-xs font-bold text-ink-500 uppercase">Step 1</p>
                <h2 className="text-lg font-black">Delivery address</h2>
              </div>
            </div>
            {addresses.isError && (
              <p className="mt-4 text-sm font-semibold text-danger-500">
                Addresses could not be loaded. Try refreshing this page.
              </p>
            )}
            <div className="mt-5 grid gap-3">
              {addresses.data?.map((address) => (
                <label
                  key={address.id}
                  className={`flex cursor-pointer gap-3 rounded-lg border p-4 ${selectedAddressId === address.id ? "border-brand-500 bg-brand-50 ring-2 ring-brand-100" : "border-line"}`}
                >
                  <input
                    type="radio"
                    name="address"
                    checked={selectedAddressId === address.id}
                    onChange={() => setSelectedAddressId(address.id)}
                    className="mt-1 accent-brand-600"
                  />
                  <span className="text-sm">
                    <span className="font-black">
                      {address.label} · {address.fullName}
                    </span>
                    {address.defaultAddress && (
                      <span className="ml-2 rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase">
                        Default
                      </span>
                    )}
                    <span className="mt-1 block leading-6 text-ink-700">
                      {address.lineOne}
                      {address.lineTwo ? `, ${address.lineTwo}` : ""}
                      <br />
                      {address.city}, {address.region} {address.postalCode} · {address.countryCode}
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
              className="mt-4 text-sm font-bold text-brand-600"
            >
              {showAddressForm ? "Cancel" : "+ Add a new address"}
            </button>
            {showAddressForm && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  createAddress.mutate();
                }}
                className="mt-4 grid gap-3 rounded-lg border border-line bg-slate-50 p-4 sm:grid-cols-2"
              >
                {[
                  { key: "label", label: "Address label", placeholder: "Home" },
                  { key: "fullName", label: "Full name", placeholder: "Alex Morgan" },
                  { key: "lineOne", label: "Street address", placeholder: "123 Market Street" },
                  { key: "lineTwo", label: "Apartment, suite (optional)", placeholder: "Apt 4B" },
                  { key: "city", label: "City", placeholder: "San Francisco" },
                  { key: "region", label: "State / region", placeholder: "California" },
                  { key: "postalCode", label: "Postal code", placeholder: "94105" },
                  { key: "countryCode", label: "Country code", placeholder: "US" },
                  { key: "phone", label: "Phone", placeholder: "+1 555 010 1234" },
                ].map(({ key, label, placeholder }) => (
                  <label
                    key={key}
                    className={`text-sm font-semibold ${key === "lineOne" || key === "lineTwo" ? "sm:col-span-2" : ""}`}
                  >
                    {label}
                    <input
                      required={key !== "lineTwo"}
                      maxLength={key === "countryCode" ? 2 : undefined}
                      value={String(form[key as keyof AddressPayload] ?? "")}
                      onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                      placeholder={placeholder}
                      className="mt-1 h-11 w-full rounded-md border border-line bg-white px-3"
                    />
                  </label>
                ))}
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={form.defaultAddress}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, defaultAddress: event.target.checked }))
                    }
                    className="accent-brand-600"
                  />{" "}
                  Make this my default address
                </label>
                {createAddress.isError && (
                  <p role="alert" className="text-sm font-semibold text-danger-500 sm:col-span-2">
                    {createAddress.error instanceof ApiError
                      ? createAddress.error.message
                      : "Address could not be saved."}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={createAddress.isPending}
                  className="rounded-md bg-brand-600 px-5 py-2.5 text-sm font-bold text-white sm:col-span-2"
                >
                  {createAddress.isPending ? "Saving…" : "Save and use address"}
                </button>
              </form>
            )}
          </section>

          <section className="surface-card rounded-xl p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-brand-600">
                <PackageCheck aria-hidden="true" size={19} />
              </span>
              <div>
                <p className="text-xs font-bold text-ink-500 uppercase">Step 2</p>
                <h2 className="text-lg font-black">Shipping method</h2>
              </div>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label
                className={`cursor-pointer rounded-lg border p-4 ${shippingMethod === "STANDARD" ? "border-brand-500 bg-brand-50 ring-2 ring-brand-100" : "border-line"}`}
              >
                <input
                  type="radio"
                  name="shipping"
                  checked={shippingMethod === "STANDARD"}
                  onChange={() => setShippingMethod("STANDARD")}
                  className="mr-2 accent-brand-600"
                />
                <span className="font-black">Standard</span>
                <span className="mt-2 block text-sm text-ink-500">
                  3–7 business days · {cart.data.total >= 50 ? "Free" : money(5.99)}
                </span>
              </label>
              <label
                className={`cursor-pointer rounded-lg border p-4 ${shippingMethod === "EXPRESS" ? "border-brand-500 bg-brand-50 ring-2 ring-brand-100" : "border-line"}`}
              >
                <input
                  type="radio"
                  name="shipping"
                  checked={shippingMethod === "EXPRESS"}
                  onChange={() => setShippingMethod("EXPRESS")}
                  className="mr-2 accent-brand-600"
                />
                <span className="font-black">Express</span>
                <span className="mt-2 block text-sm text-ink-500">1–2 business days · {money(14.99)}</span>
              </label>
            </div>
          </section>
        </div>

        <aside className="surface-card rounded-xl p-5 lg:sticky lg:top-40 sm:p-6">
          <h2 className="text-xl font-black">Order summary</h2>
          <ul className="mt-4 max-h-48 space-y-3 overflow-auto border-b border-line pb-4 text-sm">
            {cart.data.items.map((line) => (
              <li key={line.variantId ?? line.productId} className="flex justify-between gap-3">
                <span className="line-clamp-2">
                  {line.quantity} × {line.title} <span className="text-ink-500">({line.variantName})</span>
                </span>
                <span className="shrink-0 font-bold">{money(line.unitPrice * line.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{money(cart.data.subtotal)}</dd>
            </div>
            {cart.data.discount > 0 && (
              <div className="flex justify-between font-bold text-success-500">
                <dt>Discount</dt>
                <dd>−{money(cart.data.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Shipping</dt>
              <dd>{shippingFee ? money(shippingFee) : "Free"}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-4 text-lg font-black">
              <dt>Total</dt>
              <dd>{money(cart.data.total + shippingFee)}</dd>
            </div>
          </dl>
          {checkout.isError && (
            <p role="alert" className="mt-4 text-sm font-semibold text-danger-500">
              {checkout.error instanceof ApiError ? checkout.error.message : "Checkout could not be started."}
            </p>
          )}
          <button
            type="button"
            disabled={!selectedAddressId || checkout.isPending}
            onClick={() => checkout.mutate()}
            className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-accent-400 px-5 font-black text-ink-950 hover:bg-accent-500 disabled:bg-slate-300"
          >
            <CreditCard aria-hidden="true" size={19} />
            {checkout.isPending ? "Opening Stripe…" : "Continue to payment"}
          </button>
          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-ink-500">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 shrink-0 text-success-500" size={15} /> You
            will review and pay on Stripe&apos;s secure, test-mode hosted checkout.
          </p>
        </aside>
      </div>
    </main>
  );
}
