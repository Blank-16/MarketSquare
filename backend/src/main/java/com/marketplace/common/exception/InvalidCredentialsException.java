package com.marketplace.common.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

public class InvalidCredentialsException extends MarketplaceException {

  public InvalidCredentialsException() {
    super(
        "INVALID_CREDENTIALS",
        "Email or password is incorrect",
        HttpStatus.UNAUTHORIZED,
        List.of());
  }
}
