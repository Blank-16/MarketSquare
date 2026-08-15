package com.marketplace.catalog.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record ProductUpdateRequest(
        @NotBlank String title,
        @NotBlank String description,
        @NotNull @DecimalMin(value = "0.0", inclusive = true) BigDecimal price,
        @Min(0) int stockQuantity,
        @NotNull UUID categoryId,
        List<String> imageUrls) {}
