package com.marketplace.common.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

public class ResourceNotFoundException extends MarketplaceException {

    public ResourceNotFoundException(String errorCode, String message) {
        super(errorCode, message, HttpStatus.NOT_FOUND, List.of());
    }
}
