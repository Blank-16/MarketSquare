import { beforeEach, describe, expect, it } from "vitest";
import { MAX_VISIBLE_TOASTS, toast, useToastStore } from "@/hooks/useToast";

describe("toast store", () => {
  beforeEach(() => useToastStore.getState().clearToasts());

  it("collapses identical toasts into one", () => {
    const first = toast.warning("Only 2 left", "Inventory Notice");
    const second = toast.warning("Only 2 left", "Inventory Notice");
    expect(second).toBe(first);
    expect(useToastStore.getState().toasts).toHaveLength(1);
  });

  it("keeps only the newest toasts", () => {
    for (let i = 0; i < MAX_VISIBLE_TOASTS + 2; i += 1) toast.info(`message ${i}`);
    const { toasts } = useToastStore.getState();
    expect(toasts).toHaveLength(MAX_VISIBLE_TOASTS);
    expect(toasts.at(-1)?.message).toBe(`message ${MAX_VISIBLE_TOASTS + 1}`);
  });

  it("issues unique ids and dismisses by id", () => {
    const a = toast.success("a");
    const b = toast.success("b");
    expect(a).not.toBe(b);
    toast.dismiss(a);
    expect(useToastStore.getState().toasts.map((t) => t.id)).toEqual([b]);
  });
});
