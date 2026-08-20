package com.marketplace.promotion.dto;

import com.marketplace.promotion.entity.PromotionType;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record PromotionResponse(
    UUID id,
    String code,
    String name,
    PromotionType type,
    BigDecimal value,
    BigDecimal minimumSubtotal,
    Instant startsAt,
    Instant endsAt,
    boolean active) {}
