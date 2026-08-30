package com.marketplace.order.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record OrderResponse(
    UUID id,
    String status,
    BigDecimal subtotal,
    BigDecimal discount,
    BigDecimal shippingFee,
    BigDecimal total,
    String currency,
    String couponCode,
    List<OrderItemResponse> items,
    String shippingMethod,
    String shippingName,
    String shippingAddress,
    String trackingNumber,
    Instant deliveredAt,
    Instant returnEligibleUntil,
    boolean cancellable,
    boolean returnable,
    boolean fulfillmentOnHold,
    String checkoutUrl,
    Instant createdAt) {}
