package com.marketplace.common.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

/** Base type for all business-rule failures; carries enough detail to build the API error contract. */
public abstract class MarketplaceException extends RuntimeException {

    private final String errorCode;
    private final HttpStatus status;
    private final List<String> details;

    protected MarketplaceException(String errorCode, String message, HttpStatus status, List<String> details) {
        super(message);
        this.errorCode = errorCode;
        this.status = status;
        this.details = details;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public List<String> getDetails() {
        return details;
    }
}
