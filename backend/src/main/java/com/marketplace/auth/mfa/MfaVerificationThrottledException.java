package com.marketplace.auth.mfa;

import com.marketplace.common.exception.MarketplaceException;
import java.util.List;
import org.springframework.http.HttpStatus;

public class MfaVerificationThrottledException extends MarketplaceException {

  public MfaVerificationThrottledException() {
    super(
        "MFA_VERIFICATION_THROTTLED",
        "Too many verification attempts. Try again later.",
        HttpStatus.TOO_MANY_REQUESTS,
        List.of());
  }
}
