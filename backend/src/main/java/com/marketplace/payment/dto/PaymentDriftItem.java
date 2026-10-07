package com.marketplace.payment.dto;

import java.time.Instant;
import java.util.UUID;

/** One row of {@code v_payment_order_drift}: an order and payment whose states disagree. */
public record PaymentDriftItem(
    UUID orderId,
    UUID paymentId,
    String driftType,
    String orderStatus,
    String paymentStatus,
    Instant since) {}
