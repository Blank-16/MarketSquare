package com.marketplace.order.event;

import java.time.Instant;
import java.util.UUID;

public record OrderStatusChanged(UUID orderId, UUID buyerId, String newStatus, Instant occurredAt) {

    public OrderStatusChanged(UUID orderId, UUID buyerId, String newStatus) {
        this(orderId, buyerId, newStatus, Instant.now());
    }
}
