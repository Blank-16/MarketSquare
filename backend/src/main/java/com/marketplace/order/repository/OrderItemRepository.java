package com.marketplace.order.repository;

import com.marketplace.order.entity.OrderItem;
import com.marketplace.order.entity.OrderStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderItemRepository extends JpaRepository<OrderItem, UUID> {

  @Query(
      "select oi from OrderItem oi where oi.productId = :productId "
          + "and oi.order.buyerId = :buyerId and oi.order.status = :status")
  List<OrderItem> findDeliveredItems(
      @Param("productId") UUID productId,
      @Param("buyerId") UUID buyerId,
      @Param("status") OrderStatus status);
}
