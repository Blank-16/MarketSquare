package com.marketplace.order.saga;

import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.repository.ProductVariantRepository;
import com.marketplace.catalog.service.InventoryReservationService;
import com.marketplace.common.config.RabbitConfig;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.fraud.service.FraudAssessmentService;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderItem;
import com.marketplace.order.event.OrderStatusChanged;
import com.marketplace.order.repository.OrderRepository;
import com.marketplace.payment.event.PaymentOutcomeEvent;
import com.marketplace.payment.service.StripeCheckoutService;
import com.marketplace.seller.repository.SellerRepository;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Applies idempotent payment outcomes asynchronously. Database mutations commit before Redis and
 * messaging side effects so failed transactions cannot publish uncommitted state.
 */
@Component
public class CheckoutSagaOrchestrator {

  private static final Logger log = LoggerFactory.getLogger(CheckoutSagaOrchestrator.class);

  private final OrderRepository orderRepository;
  private final ProductRepository productRepository;
  private final ProductVariantRepository productVariantRepository;
  private final SellerRepository sellerRepository;
  private final InventoryReservationService inventoryReservationService;
  private final DomainEventPublisher eventPublisher;
  private final StripeCheckoutService stripeCheckoutService;
  private final FraudAssessmentService fraudAssessmentService;
  private final TransactionTemplate transactionTemplate;

  public CheckoutSagaOrchestrator(
      OrderRepository orderRepository,
      ProductRepository productRepository,
      ProductVariantRepository productVariantRepository,
      SellerRepository sellerRepository,
      InventoryReservationService inventoryReservationService,
      DomainEventPublisher eventPublisher,
      StripeCheckoutService stripeCheckoutService,
      FraudAssessmentService fraudAssessmentService,
      PlatformTransactionManager transactionManager) {
    this.orderRepository = orderRepository;
    this.productRepository = productRepository;
    this.productVariantRepository = productVariantRepository;
    this.sellerRepository = sellerRepository;
    this.inventoryReservationService = inventoryReservationService;
    this.eventPublisher = eventPublisher;
    this.stripeCheckoutService = stripeCheckoutService;
    this.fraudAssessmentService = fraudAssessmentService;
    this.transactionTemplate = new TransactionTemplate(transactionManager);
  }

  @RabbitListener(queues = RabbitConfig.ORDER_PAYMENT_QUEUE)
  public void onPaymentOutcome(PaymentOutcomeEvent event) {
    switch (event.outcome()) {
      case CAPTURED -> confirmOrder(event.orderId());
      case FAILED -> cancelAndReleaseInventory(event.orderId());
    }
  }

  private void confirmOrder(UUID orderId) {
    OrderOutcome outcome;
    try {
      outcome = transactionTemplate.execute(status -> doConfirm(orderId));
    } catch (OptimisticLockingFailureException ex) {
      // Redelivery resolves the race; a cancelled result requires payment reconciliation.
      log.error(
          "optimistic-lock conflict confirming order {} after a captured payment; will retry on redelivery, "
              + "but if the order is CANCELLED when it does, this needs manual reconciliation",
          orderId,
          ex);
      throw ex;
    }

    if (outcome == null || outcome == OrderOutcome.NOT_FOUND) {
      log.warn("payment outcome received for unknown order {}", orderId);
      return;
    }
    if (outcome.refundCancelledOrder) {
      stripeCheckoutService.refund(orderId);
      transactionTemplate.executeWithoutResult(
          status ->
              orderRepository
                  .findById(orderId)
                  .filter(
                      order ->
                          order.getStatus() == com.marketplace.order.entity.OrderStatus.CANCELLED)
                  .ifPresent(
                      order -> {
                        order.markRefunded();
                        publishStatusChanged(orderId, order.getBuyerId(), "REFUNDED");
                      }));
      return;
    }
    if (outcome == OrderOutcome.ALREADY_PROCESSED) {
      log.debug("order {} already processed, ignoring duplicate CAPTURED delivery", orderId);
      return;
    }
  }

  private void cancelAndReleaseInventory(UUID orderId) {
    OrderOutcome outcome;
    try {
      outcome = transactionTemplate.execute(status -> doCancel(orderId));
    } catch (OptimisticLockingFailureException ex) {
      // The winning transaction resolved the order; redelivery observes the final state.
      log.info(
          "optimistic-lock conflict cancelling order {}; another process resolved it first, will no-op on redelivery",
          orderId);
      return;
    }

    if (outcome == null
        || outcome == OrderOutcome.NOT_FOUND
        || outcome == OrderOutcome.ALREADY_PROCESSED) {
      if (outcome == OrderOutcome.ALREADY_PROCESSED) {
        log.debug("order {} already processed, ignoring duplicate FAILED delivery", orderId);
      } else if (outcome == OrderOutcome.NOT_FOUND) {
        log.warn("payment outcome received for unknown order {}", orderId);
      }
      return;
    }

    for (OrderItem item : outcome.items) {
      // Restore the admission counter after the authoritative database release commits.
      inventoryReservationService.releaseOnce(inventoryItemId(item), item.getQuantity(), orderId);
    }
  }

  private OrderOutcome doConfirm(UUID orderId) {
    Order order = orderRepository.findById(orderId).orElse(null);
    if (order == null) {
      return OrderOutcome.NOT_FOUND;
    }
    if (order.getStatus() == com.marketplace.order.entity.OrderStatus.CANCELLED) {
      return OrderOutcome.capturedAfterCancellation(order);
    }
    if (!order.confirm()) {
      return OrderOutcome.ALREADY_PROCESSED;
    }
    fraudAssessmentService.assessCapturedOrder(order);
    creditSellers(order);
    publishStatusChanged(order.getId(), order.getBuyerId(), "CONFIRMED");
    return OrderOutcome.processed(order);
  }

  private OrderOutcome doCancel(UUID orderId) {
    Order order = orderRepository.findById(orderId).orElse(null);
    if (order == null) {
      return OrderOutcome.NOT_FOUND;
    }
    if (order.getStatus() == com.marketplace.order.entity.OrderStatus.CANCELLED) {
      return OrderOutcome.processed(order);
    }
    if (!order.cancel()) {
      return OrderOutcome.ALREADY_PROCESSED;
    }
    for (OrderItem item : order.getItems()) {
      productRepository
          .findById(item.getProductId())
          .ifPresent(product -> releaseStock(product, item.getQuantity()));
      if (item.getVariantId() != null) {
        productVariantRepository.releaseStock(item.getVariantId(), item.getQuantity());
      }
    }
    publishStatusChanged(order.getId(), order.getBuyerId(), "CANCELLED");
    return OrderOutcome.processed(order);
  }

  private void creditSellers(Order order) {
    Set<UUID> distinctSellerIds =
        order.getItems().stream().map(OrderItem::getSellerId).collect(Collectors.toSet());
    for (UUID sellerId : distinctSellerIds) {
      sellerRepository
          .findById(sellerId)
          .ifPresent(
              seller -> {
                seller.recordCompletedOrder();
                sellerRepository.save(seller);
              });
    }
  }

  private void releaseStock(Product product, int quantity) {
    product.release(quantity);
  }

  private UUID inventoryItemId(OrderItem item) {
    return item.getVariantId() == null ? item.getProductId() : item.getVariantId();
  }

  private void publishStatusChanged(UUID orderId, UUID buyerId, String newStatus) {
    eventPublisher.publish(
        RabbitConfig.ORDER_EXCHANGE,
        "order.status.changed",
        new OrderStatusChanged(orderId, buyerId, newStatus));
  }

  private static final class OrderOutcome {
    private static final OrderOutcome NOT_FOUND = new OrderOutcome(null, false);
    private static final OrderOutcome ALREADY_PROCESSED = new OrderOutcome(null, false);

    private final List<OrderItem> items;
    private final boolean refundCancelledOrder;

    private OrderOutcome(List<OrderItem> items, boolean refundCancelledOrder) {
      this.items = items;
      this.refundCancelledOrder = refundCancelledOrder;
    }

    private static OrderOutcome processed(Order order) {
      return new OrderOutcome(List.copyOf(order.getItems()), false);
    }

    private static OrderOutcome capturedAfterCancellation(Order order) {
      return new OrderOutcome(List.copyOf(order.getItems()), true);
    }
  }
}
