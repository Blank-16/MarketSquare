package com.marketplace.order.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record OrderItemResponse(
    UUID productId,
    UUID variantId,
    UUID sellerId,
    String title,
    String sku,
    BigDecimal unitPrice,
    int quantity) {}
