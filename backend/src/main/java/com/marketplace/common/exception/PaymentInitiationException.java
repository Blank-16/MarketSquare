package com.marketplace.common.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

/** The order and its stock reservation are valid, but the upstream payment provider could not be reached or errored. */
public class PaymentInitiationException extends MarketplaceException {

    public PaymentInitiationException(String message) {
        super("PAYMENT_INITIATION_FAILED", message, HttpStatus.BAD_GATEWAY, List.of());
    }
}
