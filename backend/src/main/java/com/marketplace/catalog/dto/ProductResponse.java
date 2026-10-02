package com.marketplace.catalog.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ProductResponse(
    UUID id,
    UUID sellerId,
    UUID categoryId,
    String categorySlug,
    String categoryName,
    String title,
    String description,
    BigDecimal price,
    int stockQuantity,
    String status,
    List<String> imageUrls,
    Instant createdAt,
    String brand,
    List<ProductVariantResponse> variants,
    BigDecimal compareAtPrice,
    boolean available,
    Integer maxOrderQuantity) {}
