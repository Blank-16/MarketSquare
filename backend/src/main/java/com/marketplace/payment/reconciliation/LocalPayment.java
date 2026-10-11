package com.marketplace.payment.reconciliation;

import java.util.UUID;

public record LocalPayment(
    String sessionId,
    UUID paymentId,
    UUID orderId,
    String status,
    String paymentIntentId,
    Long refundedMinor,
    boolean hasDispute) {}
