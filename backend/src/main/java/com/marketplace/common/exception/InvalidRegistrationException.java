package com.marketplace.common.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

/** Rejects a registration request that is well-formed but not something self-service signup is allowed to do. */
public class InvalidRegistrationException extends MarketplaceException {

    public InvalidRegistrationException(String message) {
        super("INVALID_REGISTRATION", message, HttpStatus.BAD_REQUEST, List.of());
    }
}
