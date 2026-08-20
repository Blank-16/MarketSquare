package com.marketplace.promotion.dto;

import com.marketplace.promotion.entity.PromotionType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;

public record PromotionRequest(
    @NotBlank @Size(max = 40) String code,
    @NotBlank @Size(max = 160) String name,
    @NotNull PromotionType type,
    @NotNull @DecimalMin("0.01") @Digits(integer = 17, fraction = 2) BigDecimal value,
    @NotNull @DecimalMin("0.00") @Digits(integer = 17, fraction = 2) BigDecimal minimumSubtotal,
    @NotNull Instant startsAt,
    @NotNull Instant endsAt,
    boolean active) {}
