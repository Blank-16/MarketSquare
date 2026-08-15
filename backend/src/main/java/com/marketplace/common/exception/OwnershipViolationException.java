package com.marketplace.common.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

/** Thrown when an authenticated principal acts on a resource they do not own, even if their role would otherwise permit the action. */
public class OwnershipViolationException extends MarketplaceException {

    public OwnershipViolationException(String message) {
        super("OWNERSHIP_VIOLATION", message, HttpStatus.FORBIDDEN, List.of());
    }
}
