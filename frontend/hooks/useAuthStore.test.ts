import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "@/hooks/useAuthStore";
import type { AuthResponse } from "@/types/auth";

const steppedUpSession: AuthResponse = {
  userId: "10000000-0000-0000-0000-000000000001",
  email: "owner@example.com",
  role: "SUPER_ADMIN",
  permissions: ["platform:administrators:manage"],
  accessToken: "signed-token",
  mfaEnabled: true,
  mfaVerified: true,
};

describe("authentication store MFA state", () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it("retains MFA state from the signed session response", () => {
    useAuthStore.getState().setSession(steppedUpSession);

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: "signed-token",
      mfaEnabled: true,
      mfaVerified: true,
    });
  });

  it("requires another factor without signing the staff member out", () => {
    useAuthStore.getState().setSession(steppedUpSession);

    useAuthStore.getState().requireMfaVerification();

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: "signed-token",
      email: "owner@example.com",
      mfaEnabled: true,
      mfaVerified: false,
    });
  });
});
