package com.marketplace.fraud.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record FraudReviewResponse(
    UUID id,
    UUID orderId,
    String orderStatus,
    String status,
    int riskScore,
    String policyVersion,
    List<FraudSignalResponse> signals,
    BigDecimal orderTotal,
    String currency,
    String shippingMethod,
    String buyerEmail,
    Instant orderCreatedAt,
    UUID reviewedBy,
    String decisionReason,
    Instant reviewedAt,
    Instant createdAt) {

  public FraudReviewResponse {
    signals = List.copyOf(signals);
  }
}
