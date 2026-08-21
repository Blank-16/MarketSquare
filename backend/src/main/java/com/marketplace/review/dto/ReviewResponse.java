package com.marketplace.review.dto;

import java.time.Instant;
import java.util.UUID;

public record ReviewResponse(
    UUID id,
    UUID productId,
    short rating,
    String comment,
    boolean verifiedPurchase,
    Instant createdAt) {}
