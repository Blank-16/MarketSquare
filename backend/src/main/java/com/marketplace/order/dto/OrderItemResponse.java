package com.marketplace.order.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record OrderItemResponse(UUID productId, UUID sellerId, BigDecimal unitPrice, int quantity) {}
