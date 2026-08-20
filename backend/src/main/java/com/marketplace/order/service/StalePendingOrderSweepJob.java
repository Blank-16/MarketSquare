package com.marketplace.order.service;

import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.repository.ProductVariantRepository;
import com.marketplace.catalog.service.InventoryReservationService;
import com.marketplace.common.config.RabbitConfig;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderItem;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.event.OrderStatusChanged;
import com.marketplace.order.repository.OrderRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Releases inventory for checkout records abandoned before a Stripe session was attached. */
@Component
public class StalePendingOrderSweepJob {

  private static final Logger log = LoggerFactory.getLogger(StalePendingOrderSweepJob.class);
  private static final long SWEEP_INTERVAL_MILLIS = 5 * 60 * 1000;
  private static final long STALE_AFTER_MINUTES = 10;

  private final OrderRepository orderRepository;
  private final ProductRepository productRepository;
  private final ProductVariantRepository productVariantRepository;
  private final InventoryReservationService inventoryReservationService;
  private final DomainEventPublisher eventPublisher;
  private final TransactionTemplate transactionTemplate;

  public StalePendingOrderSweepJob(
      OrderRepository orderRepository,
      ProductRepository productRepository,
      ProductVariantRepository productVariantRepository,
      InventoryReservationService inventoryReservationService,
      DomainEventPublisher eventPublisher,
      PlatformTransactionManager transactionManager) {
    this.orderRepository = orderRepository;
    this.productRepository = productRepository;
    this.productVariantRepository = productVariantRepository;
    this.inventoryReservationService = inventoryReservationService;
    this.eventPublisher = eventPublisher;
    this.transactionTemplate = new TransactionTemplate(transactionManager);
  }

  @Scheduled(fixedRate = SWEEP_INTERVAL_MILLIS)
  public void sweep() {
    Instant threshold = Instant.now().minus(STALE_AFTER_MINUTES, ChronoUnit.MINUTES);
    List<Order> staleOrders =
        orderRepository.findByStatusAndStripeSessionIdIsNullAndCreatedAtBefore(
            OrderStatus.PENDING, threshold);

    int released = 0;
    for (Order order : staleOrders) {
      if (releaseOneStaleOrder(order.getId())) {
        released++;
      }
    }

    if (!staleOrders.isEmpty()) {
      log.warn(
          "stale-pending sweep: released {} of {} candidate orders", released, staleOrders.size());
    }
  }

  /** Isolates each cleanup so one optimistic-lock conflict cannot roll back the batch. */
  private boolean releaseOneStaleOrder(UUID orderId) {
    List<OrderItem> releasedItems;
    try {
      releasedItems =
          transactionTemplate.execute(
              status -> {
                Order order = orderRepository.findById(orderId).orElse(null);
                if (order == null || !order.cancel()) {
                  return null;
                }
                for (OrderItem item : order.getItems()) {
                  productRepository
                      .findById(item.getProductId())
                      .ifPresent(product -> product.release(item.getQuantity()));
                  if (item.getVariantId() != null) {
                    productVariantRepository.releaseStock(item.getVariantId(), item.getQuantity());
                  }
                }
                eventPublisher.publish(
                    RabbitConfig.ORDER_EXCHANGE,
                    "order.status.changed",
                    new OrderStatusChanged(
                        order.getId(), order.getBuyerId(), order.getStatus().name()));
                log.warn(
                    "released stale PENDING order {} with no Stripe session ({} minutes old)",
                    orderId,
                    STALE_AFTER_MINUTES);
                return List.copyOf(order.getItems());
              });
    } catch (OptimisticLockingFailureException ex) {
      // Another handler resolved the order after this sweep selected it.
      log.info(
          "order {} was concurrently resolved by another process during the stale-order sweep; skipping",
          orderId);
      return false;
    }

    if (releasedItems == null) {
      return false;
    }

    for (OrderItem item : releasedItems) {
      inventoryReservationService.releaseOnce(
          item.getVariantId() == null ? item.getProductId() : item.getVariantId(),
          item.getQuantity(),
          orderId);
    }
    return true;
  }
}
