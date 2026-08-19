package com.marketplace.common.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

public class EmailAlreadyRegisteredException extends MarketplaceException {

  public EmailAlreadyRegisteredException(String email) {
    super(
        "EMAIL_ALREADY_REGISTERED",
        "An account with email " + email + " already exists",
        HttpStatus.CONFLICT,
        List.of());
  }
}
