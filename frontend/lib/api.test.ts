import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/hooks/useAuthStore";
import { api } from "@/lib/api";
import type { AuthResponse } from "@/types/auth";

const steppedUpSession: AuthResponse = {
  userId: "10000000-0000-0000-0000-000000000001",
  email: "owner@example.com",
  role: "SUPER_ADMIN",
  permissions: ["admin:access"],
  accessToken: "signed-token",
  mfaEnabled: true,
  mfaVerified: true,
};

describe("API MFA expiry handling", () => {
  beforeEach(() => {
    useAuthStore.getState().setSession(steppedUpSession);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { code: "ACCESS_DENIED", message: "Access denied", details: [] },
          }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
  });

  it("requires a new factor when a privileged request is rejected", async () => {
    await expect(api.get("/admin/orders")).rejects.toMatchObject({ status: 403 });

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: "signed-token",
      mfaEnabled: true,
      mfaVerified: false,
    });
  });

  it("does not reinterpret an ordinary forbidden response as MFA expiry", async () => {
    await expect(api.get("/orders")).rejects.toMatchObject({ status: 403 });

    expect(useAuthStore.getState().mfaVerified).toBe(true);
  });
});
