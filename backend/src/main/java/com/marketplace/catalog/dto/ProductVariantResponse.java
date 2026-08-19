package com.marketplace.catalog.dto;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

public record ProductVariantResponse(
    UUID id,
    String sku,
    String name,
    BigDecimal price,
    BigDecimal compareAtPrice,
    int stockQuantity,
    Map<String, String> attributes,
    boolean available) {}
