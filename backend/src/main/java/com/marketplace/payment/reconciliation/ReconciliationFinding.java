package com.marketplace.payment.reconciliation;

import java.time.Instant;
import java.util.UUID;

public record ReconciliationFinding(
    String sessionId, UUID orderId, FindingType type, String detail, Instant sessionCreatedAt) {}
