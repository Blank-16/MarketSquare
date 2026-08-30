package com.marketplace.order.repository;

import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderStatus;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderRepository extends JpaRepository<Order, UUID> {

  Page<Order> findByBuyerId(UUID buyerId, Pageable pageable);

  Page<Order> findByBuyerIdAndStatus(UUID buyerId, OrderStatus status, Pageable pageable);

  boolean existsByIdAndBuyerId(UUID id, UUID buyerId);

  long countByBuyerIdAndStatusInAndIdNot(
      UUID buyerId, Collection<OrderStatus> statuses, UUID excludedOrderId);

  @Query(
      "select distinct o from Order o join o.items i where i.sellerId = :sellerId order by o.createdAt desc")
  Page<Order> findBySellerId(@Param("sellerId") UUID sellerId, Pageable pageable);

  Optional<Order> findByStripeSessionId(String stripeSessionId);

  /** Finds abandoned pending orders that cannot receive a Stripe webhook. */
  List<Order> findByStatusAndStripeSessionIdIsNullAndCreatedAtBefore(
      OrderStatus status, Instant threshold);
}
