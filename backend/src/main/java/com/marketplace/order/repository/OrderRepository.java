package com.marketplace.order.repository;

import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderRepository extends JpaRepository<Order, UUID> {

    Page<Order> findByBuyerId(UUID buyerId, Pageable pageable);

    Page<Order> findByBuyerIdAndStatus(UUID buyerId, OrderStatus status, Pageable pageable);

    Optional<Order> findByStripeSessionId(String stripeSessionId);

    /**
     * Finds orders stuck in PENDING with no Stripe session ever attached — the signature of a
     * process crash between OrderServiceImpl.checkout()'s Phase 2 (order created, stock
     * committed) and Phase 3 (Stripe call). Without this, such an order has no path to ever
     * resolve: no session means Stripe's webhook has nothing to fire against it. See
     * StalePendingOrderSweepJob and DESIGN.md.
     */
    List<Order> findByStatusAndStripeSessionIdIsNullAndCreatedAtBefore(OrderStatus status, Instant threshold);
}
