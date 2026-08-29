import { create } from "zustand";
import type { AuthResponse, StaffPermission, UserRole } from "@/types/auth";

interface AuthState {
  userId: string | null;
  email: string | null;
  role: UserRole | null;
  permissions: StaffPermission[];
  accessToken: string | null;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  sessionReady: boolean;
  setSession: (auth: AuthResponse) => void;
  clearSession: () => void;
  requireMfaVerification: () => void;
  markSessionReady: () => void;
}

/**
 * Access token lives in memory only, matching the short-lived-token-in-memory design in
 * DESIGN.md: it is lost on a hard refresh, and lib/api.ts silently recovers it via the
 * httpOnly refresh cookie on the next request.
 */
export const useAuthStore = create<AuthState>((set) => ({
  userId: null,
  email: null,
  role: null,
  permissions: [],
  accessToken: null,
  mfaEnabled: false,
  mfaVerified: false,
  sessionReady: false,
  setSession: (auth) =>
    set({
      userId: auth.userId,
      email: auth.email,
      role: auth.role,
      permissions: auth.permissions,
      accessToken: auth.accessToken,
      mfaEnabled: auth.mfaEnabled,
      mfaVerified: auth.mfaVerified,
      sessionReady: true,
    }),
  clearSession: () =>
    set({
      userId: null,
      email: null,
      role: null,
      permissions: [],
      accessToken: null,
      mfaEnabled: false,
      mfaVerified: false,
      sessionReady: true,
    }),
  requireMfaVerification: () => set({ mfaVerified: false }),
  markSessionReady: () => set({ sessionReady: true }),
}));
