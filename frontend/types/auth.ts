export type UserRole = "BUYER" | "SELLER" | "ADMIN" | "SUPER_ADMIN";
export type SelfServiceRole = Extract<UserRole, "BUYER" | "SELLER">;

export type StaffPermission =
  | "admin:access"
  | "admin:sellers:read"
  | "admin:sellers:manage"
  | "admin:orders:read"
  | "admin:orders:manage"
  | "admin:fraud:read"
  | "admin:fraud:manage"
  | "admin:promotions:read"
  | "admin:promotions:manage"
  | "admin:support:read"
  | "admin:support:manage"
  | "platform:administrators:manage"
  | "platform:audit:read"
  | "platform:settings:manage";

export interface AuthResponse {
  userId: string;
  email: string;
  role: UserRole;
  permissions: StaffPermission[];
  accessToken: string;
  mfaEnabled: boolean;
  mfaVerified: boolean;
}

export interface RegisterPayload {
  email: string;
  password: string;
  role: SelfServiceRole;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}
