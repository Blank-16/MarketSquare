package com.marketplace.payment.service;

import java.time.Instant;

/** The parts of a Stripe dispute the platform records, free of Stripe types. */
public record DisputeSnapshot(
    String stripeDisputeId,
    String paymentIntentId,
    String status,
    String reason,
    long amountMinor,
    String currency,
    Instant evidenceDueBy,
    boolean closed) {}
