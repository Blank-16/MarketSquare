export type UserRole = "BUYER" | "SELLER" | "ADMIN";

export interface AuthResponse {
  userId: string;
  email: string;
  role: UserRole;
  accessToken: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  role: UserRole;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}
