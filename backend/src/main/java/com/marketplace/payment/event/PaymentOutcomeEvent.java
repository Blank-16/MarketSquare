package com.marketplace.payment.event;

import java.time.Instant;
import java.util.UUID;

/** Single event shape for both payment outcomes so the saga orchestrator can consume one queue without a type-per-payload mismatch. */
public record PaymentOutcomeEvent(UUID orderId, Outcome outcome, String stripeSessionId, String reason, Instant occurredAt) {

    public enum Outcome {
        CAPTURED,
        FAILED
    }

    public static PaymentOutcomeEvent captured(UUID orderId, String stripeSessionId) {
        return new PaymentOutcomeEvent(orderId, Outcome.CAPTURED, stripeSessionId, null, Instant.now());
    }

    public static PaymentOutcomeEvent failed(UUID orderId, String stripeSessionId, String reason) {
        return new PaymentOutcomeEvent(orderId, Outcome.FAILED, stripeSessionId, reason, Instant.now());
    }
}
