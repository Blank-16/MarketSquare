import { create } from "zustand";
import type { AuthResponse, UserRole } from "@/types/auth";

interface AuthState {
  userId: string | null;
  email: string | null;
  role: UserRole | null;
  accessToken: string | null;
  setSession: (auth: AuthResponse) => void;
  clearSession: () => void;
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
  accessToken: null,
  setSession: (auth) =>
    set({ userId: auth.userId, email: auth.email, role: auth.role, accessToken: auth.accessToken }),
  clearSession: () => set({ userId: null, email: null, role: null, accessToken: null }),
}));
