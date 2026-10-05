"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Heart,
  KeyRound,
  MapPin,
  PackageCheck,
  Pencil,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AddressForm } from "@/components/account/AddressForm";
import { useAuthStore } from "@/hooks/useAuthStore";
import { toast } from "@/hooks/useToast";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";
import { addressService } from "@/services/addressService";
import { authService } from "@/services/authService";
import { ApiError } from "@/types/api-error";
import type { Address, AddressPayload } from "@/types/address";

function toPayload(address: Address, defaultAddress = address.defaultAddress): AddressPayload {
  return {
    label: address.label,
    fullName: address.fullName,
    lineOne: address.lineOne,
    lineTwo: address.lineTwo,
    city: address.city,
    region: address.region,
    postalCode: address.postalCode,
    countryCode: address.countryCode,
    phone: address.phone,
    defaultAddress,
  };
}

export default function AccountPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { email, role, permissions } = useAuthStore();
  const clearSession = useAuthStore((state) => state.clearSession);
  const [addressMode, setAddressMode] = useState<"closed" | "create" | string>("closed");
  const [deleteCandidate, setDeleteCandidate] = useState<string>();
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const addresses = useQuery({
    queryKey: ["addresses"],
    queryFn: addressService.list,
    enabled: Boolean(email),
  });
  const createAddress = useMutation({
    mutationFn: addressService.create,
    onSuccess: () => {
      setAddressMode("closed");
      toast.success("Delivery address saved.", "Address Added");
      void queryClient.invalidateQueries({ queryKey: ["addresses"] });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.details?.length
            ? err.details.join("; ")
            : err.message
          : "Address could not be saved.";
      toast.error(msg, "Validation Error");
    },
  });
  const updateAddress = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AddressPayload }) =>
      addressService.update(id, payload),
    onSuccess: () => {
      setAddressMode("closed");
      toast.success("Delivery address updated.", "Address Updated");
      void queryClient.invalidateQueries({ queryKey: ["addresses"] });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.details?.length
            ? err.details.join("; ")
            : err.message
          : "Address could not be updated.";
      toast.error(msg, "Validation Error");
    },
  });
  const removeAddress = useMutation({
    mutationFn: addressService.remove,
    onSuccess: () => {
      setDeleteCandidate(undefined);
      toast.info("Address removed.");
      void queryClient.invalidateQueries({ queryKey: ["addresses"] });
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : "Address could not be removed.";
      toast.error(msg, "Error");
    },
  });
  const changePassword = useMutation({
    mutationFn: authService.changePassword,
    onSuccess: () => {
      clearSession();
      queryClient.clear();
      router.replace("/login?passwordChanged=1");
    },
  });

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    changePassword.mutate({ currentPassword, newPassword });
  }

  if (!email) {
    return (
      <main className="container-shell py-20 text-center">
        <UserRound className="mx-auto text-brand-600" size={48} />
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">Sign in to manage your account</h1>
        <Link
          href="/login?next=/account"
          className="mt-5 inline-flex rounded-full bg-primary px-6 py-3 font-semibold tracking-tight text-on-primary"
        >
          Sign in
        </Link>
      </main>
    );
  }

  const activeAddress = addresses.data?.find((address) => address.id === addressMode);
  const addressError = createAddress.error ?? updateAddress.error;

  return (
    <main className="container-shell py-8 sm:py-12">
      <div className="mb-8">
        <p className="eyebrow">Your account</p>
        <h1 className="display-title mt-3 text-4xl sm:text-5xl">Welcome back.</h1>
        <p className="mt-2 text-sm text-ink-500">{email}</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Account shortcuts">
        {[
          {
            href: "/orders",
            icon: PackageCheck,
            title: "Orders & returns",
            body: "Track, cancel, or return",
          },
          { href: "/wishlist", icon: Heart, title: "Saved items", body: "Revisit your favorites" },
          { href: "/help", icon: ShieldCheck, title: "Help center", body: "Shipping, payments, and support" },
          role === "SELLER"
            ? {
                href: "/seller/dashboard",
                icon: Store,
                title: "Seller center",
                body: "Listings, stock, and orders",
              }
            : hasStaffPermission(permissions, staffPermissions.adminAccess)
              ? { href: "/admin", icon: Store, title: "Admin console", body: "Marketplace operations" }
              : { href: "/stores", icon: Store, title: "Shop storefronts", body: "Browse approved sellers" },
        ].map(({ href, icon: Icon, title, body }) => (
          <Link
            key={title}
            href={href}
            className="surface-card rounded-2xl p-5 hover:border-brand-500/40 hover:shadow-float"
          >
            <Icon aria-hidden="true" size={23} className="text-brand-600" />
            <h2 className="mt-4 font-semibold tracking-tight">{title}</h2>
            <p className="mt-1 text-xs text-ink-500">{body}</p>
          </Link>
        ))}
      </section>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="surface-card rounded-3xl p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-brand-700 uppercase">Address book</p>
              <h2 className="display-title mt-1 text-3xl">Saved delivery addresses</h2>
            </div>
            <button
              type="button"
              onClick={() => setAddressMode((mode) => (mode === "create" ? "closed" : "create"))}
              className="flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold tracking-tight text-on-primary"
            >
              <Plus aria-hidden="true" size={16} /> Add address
            </button>
          </div>

          {addressMode === "create" && (
            <div className="mt-6">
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
              />
            </div>
          )}

          {addresses.isLoading && <div className="mt-6 h-40 animate-pulse rounded-xl bg-line" />}
          {addresses.isError && (
            <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm font-semibold text-danger-500">
              Your addresses could not be loaded.
            </p>
          )}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {addresses.data?.map((address) => (
              <article key={address.id} className="rounded-xl border border-line bg-canvas p-4">
                {addressMode === address.id ? (
                  <AddressForm
                    key={address.id}
                    initialAddress={address}
                    onSubmit={(payload) => updateAddress.mutate({ id: address.id, payload })}
                    busy={updateAddress.isPending}
                    error={
                      updateAddress.isError
                        ? updateAddress.error instanceof ApiError
                          ? updateAddress.error.message
                          : "Address could not be updated."
                        : undefined
                    }
                    submitLabel="Update address"
                  />
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <MapPin aria-hidden="true" size={17} className="text-brand-600" />
                        <h3 className="font-semibold tracking-tight">{address.label}</h3>
                      </div>
                      {address.defaultAddress && (
                        <span className="rounded-full bg-brand-100 px-2.5 py-1 text-[9px] font-semibold tracking-tight text-brand-700 uppercase">
                          Default
                        </span>
                      )}
                    </div>
                    <address className="mt-3 text-sm leading-6 text-ink-700 not-italic">
                      <strong>{address.fullName}</strong>
                      <br />
                      {address.lineOne}
                      {address.lineTwo ? `, ${address.lineTwo}` : ""}
                      <br />
                      {address.city}, {address.region} {address.postalCode}
                      <br />
                      {address.countryCode}, {address.phone}
                    </address>
                    {deleteCandidate === address.id ? (
                      <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs">
                        <p className="font-semibold text-danger-500">Remove this saved address?</p>
                        <div className="mt-3 flex gap-3">
                          <button
                            type="button"
                            disabled={removeAddress.isPending}
                            onClick={() => removeAddress.mutate(address.id)}
                            className="font-semibold tracking-tight text-danger-500"
                          >
                            Confirm remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteCandidate(undefined)}
                            className="font-semibold tracking-tight"
                          >
                            Keep it
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 flex flex-wrap gap-4 border-t border-line pt-3 text-xs font-semibold tracking-tight">
                        <button
                          type="button"
                          onClick={() => setAddressMode(address.id)}
                          className="flex items-center gap-1 text-brand-700"
                        >
                          <Pencil aria-hidden="true" size={13} /> Edit
                        </button>
                        {!address.defaultAddress && (
                          <button
                            type="button"
                            onClick={() =>
                              updateAddress.mutate({ id: address.id, payload: toPayload(address, true) })
                            }
                            className="text-brand-700"
                          >
                            Make default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteCandidate(address.id)}
                          className="flex items-center gap-1 text-danger-500"
                        >
                          <Trash2 aria-hidden="true" size={13} /> Remove
                        </button>
                      </div>
                    )}
                  </>
                )}
              </article>
            ))}
          </div>
          {addresses.data?.length === 0 && addressMode !== "create" && (
            <p className="mt-6 rounded-xl border border-dashed border-line p-8 text-center text-sm text-ink-500">
              Add an address now to make checkout faster later.
            </p>
          )}
          {addressError && !activeAddress && addressMode !== "create" && (
            <p role="alert" className="mt-4 text-sm font-semibold text-danger-500">
              {addressError instanceof ApiError ? addressError.message : "The address could not be updated."}
            </p>
          )}
        </section>

        <aside className="surface-card rounded-3xl p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 text-brand-600">
              <KeyRound aria-hidden="true" size={19} />
            </span>
            <div>
              <p className="text-xs font-semibold tracking-tight text-brand-700 uppercase">
                Sign-in security
              </p>
              <h2 className="text-lg font-semibold tracking-tight">Password</h2>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-ink-500">
            Changing your password signs out every browser session, including this one.
          </p>
          <button
            type="button"
            onClick={() => setShowPasswordForm((shown) => !shown)}
            className="mt-4 text-sm font-semibold tracking-tight text-brand-700 hover:underline"
          >
            {showPasswordForm ? "Cancel" : "Change password"}
          </button>
          {showPasswordForm && (
            <form onSubmit={submitPassword} className="mt-5 space-y-4 border-t border-line pt-5">
              <label className="block text-sm font-semibold">
                Current password
                <input
                  type="password"
                  required
                  maxLength={128}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3"
                />
              </label>
              <label className="block text-sm font-semibold">
                New password
                <input
                  type="password"
                  required
                  minLength={6}
                  maxLength={16}
                  pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{6,16}$"
                  title="Must be 6-16 characters and contain at least one uppercase, lowercase, number, and symbol"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3"
                />
              </label>
              <p className="text-xs leading-5 text-ink-500">
                Use 6-16 characters with at least one uppercase, lowercase, number, and symbol.
              </p>
              {changePassword.isError && (
                <p role="alert" className="text-sm font-semibold text-danger-500">
                  {changePassword.error instanceof ApiError
                    ? changePassword.error.message
                    : "Password could not be changed."}
                </p>
              )}
              <button
                type="submit"
                disabled={changePassword.isPending}
                className="w-full rounded-xl bg-board px-5 py-2.5 text-sm font-semibold tracking-tight text-white disabled:opacity-60"
              >
                {changePassword.isPending ? "Updating" : "Update password"}
              </button>
            </form>
          )}
        </aside>
      </div>
    </main>
  );
}
