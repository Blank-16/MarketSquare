package com.marketplace.common.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

public class InvalidTokenException extends MarketplaceException {

    public InvalidTokenException(String message) {
        super("INVALID_TOKEN", message, HttpStatus.UNAUTHORIZED, List.of());
    }
}
