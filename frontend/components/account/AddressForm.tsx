"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { FormField, Input } from "@/components/ui/Field";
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
  { key: "label", label: "Address label", placeholder: "Home", maxLength: 40 },
  { key: "fullName", label: "Full name", placeholder: "Alex Morgan", maxLength: 160 },
  { key: "lineOne", label: "Street address", placeholder: "123 Market Street", maxLength: 240 },
  { key: "lineTwo", label: "Apartment, suite (optional)", placeholder: "Apt 4B", maxLength: 240 },
  { key: "city", label: "City", placeholder: "San Francisco", maxLength: 120 },
  { key: "region", label: "State / region", placeholder: "California", maxLength: 120 },
  { key: "postalCode", label: "Postal code", placeholder: "94105", maxLength: 32 },
  {
    key: "countryCode",
    label: "Country code (2 letters)",
    placeholder: "US",
    minLength: 2,
    maxLength: 2,
    pattern: "[A-Za-z]{2}",
    title: "Two-letter country code (e.g. US, CA, IN)",
  },
  {
    key: "phone",
    label: "Phone number",
    placeholder: "+1 555 010 1234",
    minLength: 7,
    maxLength: 32,
    pattern: "[+0-9() .-]{7,32}",
    title: "Phone number (7 to 32 digits, spaces, plus or hyphens)",
  },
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
    <form
      onSubmit={submit}
      className="grid gap-3 rounded-2xl border border-teal-500/10 bg-canvas-2/60 p-5 sm:grid-cols-2 dark:border-slate-700/30"
    >
      {fields.map((field) => {
        const { key, label, placeholder } = field;
        const minLength = "minLength" in field ? field.minLength : undefined;
        const maxLength = "maxLength" in field ? field.maxLength : undefined;
        const pattern = "pattern" in field ? field.pattern : undefined;
        const title = "title" in field ? field.title : undefined;
        return (
          <div key={key} className={key === "lineOne" || key === "lineTwo" ? "sm:col-span-2" : ""}>
            <FormField label={label} htmlFor={`address-${key}`}>
              <Input
                id={`address-${key}`}
                required={key !== "lineTwo"}
                minLength={minLength}
                maxLength={maxLength}
                pattern={pattern}
                title={title}
                value={String(form[key] ?? "")}
                onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                placeholder={placeholder}
              />
            </FormField>
          </div>
        );
      })}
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
      <Button type="submit" disabled={busy} className="sm:col-span-2">
        {busy ? "Saving" : submitLabel}
      </Button>
    </form>
  );
}
