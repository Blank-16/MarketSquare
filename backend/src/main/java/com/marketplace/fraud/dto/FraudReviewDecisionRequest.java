package com.marketplace.fraud.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record FraudReviewDecisionRequest(@NotBlank @Size(max = 500) String reason) {}
