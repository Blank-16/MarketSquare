import { api } from "@/lib/api";
import type { AuthResponse } from "@/types/auth";
import type {
  MfaEnrollmentResponse,
  MfaEnrollmentVerificationResponse,
  MfaStatusResponse,
  RecoveryCodeVerificationPayload,
  TotpVerificationPayload,
} from "@/types/mfa";

export const mfaService = {
  status: () => api.get<MfaStatusResponse>("/auth/mfa/status"),
  beginEnrollment: () => api.post<MfaEnrollmentResponse>("/auth/mfa/enroll"),
  completeEnrollment: (payload: TotpVerificationPayload) =>
    api.post<MfaEnrollmentVerificationResponse>("/auth/mfa/enroll/verify", payload),
  verifyTotp: (payload: TotpVerificationPayload) => api.post<AuthResponse>("/auth/mfa/verify", payload),
  verifyRecoveryCode: (payload: RecoveryCodeVerificationPayload) =>
    api.post<AuthResponse>("/auth/mfa/recovery-codes/verify", payload),
};
