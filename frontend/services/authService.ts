import { api } from "@/lib/api";
import type { AuthResponse, ChangePasswordPayload, LoginPayload, RegisterPayload } from "@/types/auth";

export const authService = {
  register: (payload: RegisterPayload) => api.post<AuthResponse>("/auth/register", payload),
  login: (payload: LoginPayload) => api.post<AuthResponse>("/auth/login", payload),
  logout: () => api.post<void>("/auth/logout"),
  changePassword: (payload: ChangePasswordPayload) => api.post<void>("/auth/change-password", payload),
};
