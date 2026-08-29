package com.marketplace.auth.mfa;

import com.marketplace.common.exception.MarketplaceException;
import java.util.List;
import org.springframework.http.HttpStatus;

public class InvalidMfaCodeException extends MarketplaceException {

  public InvalidMfaCodeException() {
    super(
        "INVALID_MFA_CODE",
        "The multi-factor authentication code is invalid",
        HttpStatus.UNAUTHORIZED,
        List.of());
  }
}
