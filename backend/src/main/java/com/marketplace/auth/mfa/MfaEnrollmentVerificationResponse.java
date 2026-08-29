package com.marketplace.auth.mfa;

import com.marketplace.auth.dto.AuthResponse;
import java.util.List;

public record MfaEnrollmentVerificationResponse(AuthResponse session, List<String> recoveryCodes) {

  public MfaEnrollmentVerificationResponse {
    recoveryCodes = List.copyOf(recoveryCodes);
  }
}
