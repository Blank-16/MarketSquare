package com.marketplace.common.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

/** Represents a syntactically valid request whose parameter combination is not meaningful. */
public class InvalidRequestException extends MarketplaceException {

  public InvalidRequestException(String errorCode, String message) {
    super(errorCode, message, HttpStatus.BAD_REQUEST, List.of());
  }
}
