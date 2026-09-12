"use client";

import { useState, type FormEvent } from "react";
import type { Address, AddressPayload } from "@/types/address";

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
  defaultAddress: false,
};

const fields = [
  { key: "label", label: "Address label", placeholder: "Home" },
  { key: "fullName", label: "Full name", placeholder: "Alex Morgan" },
  { key: "lineOne", label: "Street address", placeholder: "123 Market Street" },
  { key: "lineTwo", label: "Apartment, suite (optional)", placeholder: "Apt 4B" },
  { key: "city", label: "City", placeholder: "San Francisco" },
  { key: "region", label: "State / region", placeholder: "California" },
  { key: "postalCode", label: "Postal code", placeholder: "94105" },
  { key: "countryCode", label: "Country code", placeholder: "US" },
  { key: "phone", label: "Phone", placeholder: "+1 555 010 1234" },
] as const;

export function AddressForm({
  initialAddress,
  onSubmit,
  busy = false,
  error,
  submitLabel = "Save address",
}: {
  initialAddress?: Address;
  onSubmit: (payload: AddressPayload) => void;
  busy?: boolean;
  error?: string;
  submitLabel?: string;
}) {
  const [form, setForm] = useState<AddressPayload>(() =>
    initialAddress
      ? {
          label: initialAddress.label,
          fullName: initialAddress.fullName,
          lineOne: initialAddress.lineOne,
          lineTwo: initialAddress.lineTwo,
          city: initialAddress.city,
          region: initialAddress.region,
          postalCode: initialAddress.postalCode,
          countryCode: initialAddress.countryCode,
          phone: initialAddress.phone,
          defaultAddress: initialAddress.defaultAddress,
        }
      : emptyAddress,
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({
      ...form,
      countryCode: form.countryCode.trim().toUpperCase(),
      lineTwo: form.lineTwo?.trim() || null,
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2">
      {fields.map(({ key, label, placeholder }) => (
        <label
          key={key}
          className={`text-sm font-semibold ${key === "lineOne" || key === "lineTwo" ? "sm:col-span-2" : ""}`}
        >
          {label}
          <input
            required={key !== "lineTwo"}
            maxLength={key === "countryCode" ? 2 : undefined}
            value={String(form[key] ?? "")}
            onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
            placeholder={placeholder}
            className="mt-1 h-11 w-full rounded-md border border-line bg-surface px-3"
          />
        </label>
      ))}
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          checked={form.defaultAddress}
          onChange={(event) => setForm((current) => ({ ...current, defaultAddress: event.target.checked }))}
          className="accent-brand-600"
        />
        Make this my default address
      </label>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger-500 sm:col-span-2">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="rounded-md bg-brand-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60 sm:col-span-2"
      >
        {busy ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
