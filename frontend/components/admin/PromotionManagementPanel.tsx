"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminErrorMessage, formatMoney } from "@/components/admin/adminPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";
import { promotionService } from "@/services/promotionService";
import type { PromotionPayload } from "@/types/promotion";

interface PromotionDraft {
  code: string;
  name: string;
  type: "PERCENT" | "FIXED";
  value: string;
  minimumSubtotal: string;
  startsAt: string;
  endsAt: string;
}

const emptyDraft: PromotionDraft = {
  code: "",
  name: "",
  type: "PERCENT",
  value: "10",
  minimumSubtotal: "0",
  startsAt: "",
  endsAt: "",
};

export function PromotionManagementPanel() {
  const permissions = useAuthStore((state) => state.permissions);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<PromotionDraft>(emptyDraft);
  const [error, setError] = useState<string>();
  const promotions = useQuery({
    queryKey: ["admin-promotions"],
    queryFn: promotionService.list,
    enabled: hasStaffPermission(permissions, staffPermissions.promotionsRead),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["admin-promotions"] });
  const create = useMutation({
    mutationFn: (payload: PromotionPayload) => promotionService.create(payload),
    onSuccess: () => {
      refresh();
      setDraft(emptyDraft);
    },
    onError: (cause: Error) => setError(adminErrorMessage(cause)),
  });
  const toggle = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PromotionPayload }) =>
      promotionService.update(id, payload),
    onSuccess: refresh,
    onError: (cause: Error) => setError(adminErrorMessage(cause)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate({
      code: draft.code.trim().toUpperCase(),
      name: draft.name.trim(),
      type: draft.type,
      value: Number(draft.value),
      minimumSubtotal: Number(draft.minimumSubtotal),
      startsAt: new Date(draft.startsAt).toISOString(),
      endsAt: new Date(draft.endsAt).toISOString(),
      active: true,
    });
  }

  if (!hasStaffPermission(permissions, staffPermissions.promotionsRead)) return null;

  return (
    <section className="surface-card mt-6 rounded-xl p-5">
      <h2 className="text-xl font-semibold tracking-tight">Promotions</h2>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
          {error}
        </p>
      )}
      {hasStaffPermission(permissions, staffPermissions.promotionsManage) && (
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DraftInput
            label="Code"
            required
            maxLength={40}
            value={draft.code}
            className="uppercase"
            onChange={(code) => setDraft((current) => ({ ...current, code }))}
          />
          <DraftInput
            label="Campaign name"
            required
            maxLength={160}
            value={draft.name}
            onChange={(name) => setDraft((current) => ({ ...current, name }))}
          />
          <label className="text-xs font-semibold">
            Discount type
            <select
              value={draft.type}
              onChange={(event) =>
                setDraft((current) => ({ ...current, type: event.target.value as PromotionDraft["type"] }))
              }
              className="mt-1 h-10 w-full rounded-xl border border-line bg-surface px-3"
            >
              <option value="PERCENT">Percent</option>
              <option value="FIXED">Fixed USD</option>
            </select>
          </label>
          <DraftInput
            label="Value"
            required
            type="number"
            min="0.01"
            step="0.01"
            value={draft.value}
            onChange={(value) => setDraft((current) => ({ ...current, value }))}
          />
          <DraftInput
            label="Minimum subtotal"
            required
            type="number"
            min="0"
            step="0.01"
            value={draft.minimumSubtotal}
            onChange={(minimumSubtotal) => setDraft((current) => ({ ...current, minimumSubtotal }))}
          />
          <DraftInput
            label="Starts at"
            required
            type="datetime-local"
            value={draft.startsAt}
            onChange={(startsAt) => setDraft((current) => ({ ...current, startsAt }))}
          />
          <DraftInput
            label="Ends at"
            required
            type="datetime-local"
            value={draft.endsAt}
            onChange={(endsAt) => setDraft((current) => ({ ...current, endsAt }))}
          />
          <button
            type="submit"
            disabled={create.isPending}
            className="self-end rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-50"
          >
            {create.isPending ? "Creating" : "Create promotion"}
          </button>
        </form>
      )}
      <div className="mt-5 divide-y divide-line">
        {promotions.data?.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div>
              <span className="font-mono font-semibold tracking-tight text-brand-700">{item.code}</span>
              <span className="ml-3 font-semibold">{item.name}</span>
              <span className="ml-2 text-xs text-ink-500">
                {item.type === "PERCENT" ? `${item.value}%` : formatMoney(item.value)}, min{" "}
                {formatMoney(item.minimumSubtotal)}
              </span>
            </div>
            {hasStaffPermission(permissions, staffPermissions.promotionsManage) ? (
              <button
                type="button"
                disabled={toggle.isPending}
                onClick={() => toggle.mutate({ id: item.id, payload: { ...item, active: !item.active } })}
                className={`rounded-full px-3 py-1 text-xs font-semibold tracking-tight disabled:opacity-50 ${item.active ? "bg-emerald-50 text-success-500" : "bg-slate-100 text-ink-500"}`}
              >
                {item.active ? "Active" : "Inactive"}
              </button>
            ) : (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold tracking-tight text-ink-500">
                {item.active ? "Active" : "Inactive"}
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

interface DraftInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  min?: string;
  step?: string;
  maxLength?: number;
  className?: string;
}

function DraftInput({ label, value, onChange, className = "", ...inputProps }: DraftInputProps) {
  return (
    <label className="text-xs font-semibold">
      {label}
      <input
        {...inputProps}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`mt-1 h-10 w-full rounded-xl border border-line px-3 ${className}`}
      />
    </label>
  );
}
