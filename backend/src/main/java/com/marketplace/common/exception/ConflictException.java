package com.marketplace.common.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

public class ConflictException extends MarketplaceException {

    public ConflictException(String errorCode, String message) {
        super(errorCode, message, HttpStatus.CONFLICT, List.of());
    }
}
