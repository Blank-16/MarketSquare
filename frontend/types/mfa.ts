import type { AuthResponse } from "@/types/auth";

export interface MfaStatusResponse {
  enabled: boolean;
  enrollmentPending: boolean;
}

export interface MfaEnrollmentResponse {
  secret: string;
  otpAuthUri: string;
}

export interface MfaEnrollmentVerificationResponse {
  session: AuthResponse;
  recoveryCodes: string[];
}

export interface TotpVerificationPayload {
  code: string;
}

export interface RecoveryCodeVerificationPayload {
  recoveryCode: string;
}
