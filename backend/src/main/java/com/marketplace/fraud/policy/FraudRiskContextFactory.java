package com.marketplace.fraud.policy;

import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.repository.OrderRepository;
import java.time.Clock;
import java.time.Duration;
import java.util.EnumSet;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class FraudRiskContextFactory {

  private static final Set<OrderStatus> CAPTURED_ORDER_STATUSES =
      EnumSet.of(
          OrderStatus.CONFIRMED,
          OrderStatus.PROCESSING,
          OrderStatus.SHIPPED,
          OrderStatus.DELIVERED,
          OrderStatus.RETURN_REQUESTED,
          OrderStatus.RETURNED,
          OrderStatus.REFUNDED);

  private final UserRepository userRepository;
  private final OrderRepository orderRepository;
  private final Clock clock;

  public FraudRiskContextFactory(
      UserRepository userRepository, OrderRepository orderRepository, Clock clock) {
    this.userRepository = userRepository;
    this.orderRepository = orderRepository;
    this.clock = clock;
  }

  public FraudRiskContext create(Order order) {
    User buyer =
        userRepository
            .findById(order.getBuyerId())
            .orElseThrow(
                () ->
                    new ResourceNotFoundException(
                        "BUYER_NOT_FOUND", "The order buyer no longer exists"));
    Duration accountAge = Duration.between(buyer.getCreatedAt(), clock.instant());
    if (accountAge.isNegative()) {
      accountAge = Duration.ZERO;
    }
    int quantity = order.getItems().stream().mapToInt(item -> item.getQuantity()).sum();
    long previousCompletedOrders =
        orderRepository.countByBuyerIdAndStatusInAndIdNot(
            order.getBuyerId(), CAPTURED_ORDER_STATUSES, order.getId());
    return new FraudRiskContext(
        order.getTotal(), order.getShippingMethod(), accountAge, previousCompletedOrders, quantity);
  }
}
