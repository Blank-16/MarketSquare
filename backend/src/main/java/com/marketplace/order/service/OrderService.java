package com.marketplace.order.service;

import com.marketplace.order.dto.OrderResponse;
import com.marketplace.order.entity.OrderStatus;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface OrderService {

    /** Reserves stock for every cart line, creates a PENDING order, and returns a Stripe checkout URL. */
    OrderResponse checkout(UUID buyerId);

    OrderResponse getById(UUID orderId, UUID buyerId);

    Page<OrderResponse> findByBuyer(UUID buyerId, OrderStatus status, Pageable pageable);

    /** Simulates fulfillment completing; a real deployment would drive this from a shipping-carrier webhook instead. */
    void markDelivered(UUID orderId);
}
