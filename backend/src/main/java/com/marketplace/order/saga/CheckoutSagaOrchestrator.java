package com.marketplace.order.saga;

import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.service.InventoryReservationService;
import com.marketplace.common.config.RabbitConfig;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderItem;
import com.marketplace.order.event.OrderStatusChanged;
import com.marketplace.order.repository.OrderRepository;
import com.marketplace.payment.event.PaymentOutcomeEvent;
import com.marketplace.seller.repository.SellerRepository;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Drives the checkout saga's remaining steps once payment is settled. Runs as an async consumer
 * rather than inline in the webhook handler so a slow or retried webhook delivery never blocks
 * Stripe's response, and so at-least-once delivery is handled by the idempotent order-state guards
 * on {@link Order#confirm()} and {@link Order#cancel()}.
 *
 * <p>Deliberately not class-level {@code @Transactional}. The Redis release and the RabbitMQ
 * status-changed publish are not rollback-able — if they ran inside the same transaction as the
 * Postgres order/stock update and that transaction's commit then failed (an
 * OptimisticLockingFailureException from {@link Order#version}, if this event and the
 * stale-order sweep genuinely raced for the same order), Postgres would roll back while Redis and
 * the notification had already irreversibly gone out. Every DB mutation happens first, in a short
 * transaction that either fully commits or fully doesn't; the non-transactional side effects only
 * happen after that transaction has actually succeeded.
 */
@Component
public class CheckoutSagaOrchestrator {

    private static final Logger log = LoggerFactory.getLogger(CheckoutSagaOrchestrator.class);

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final SellerRepository sellerRepository;
    private final InventoryReservationService inventoryReservationService;
    private final RabbitTemplate rabbitTemplate;
    private final TransactionTemplate transactionTemplate;

    public CheckoutSagaOrchestrator(
            OrderRepository orderRepository,
            ProductRepository productRepository,
            SellerRepository sellerRepository,
            InventoryReservationService inventoryReservationService,
            RabbitTemplate rabbitTemplate,
            PlatformTransactionManager transactionManager) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.sellerRepository = sellerRepository;
        this.inventoryReservationService = inventoryReservationService;
        this.rabbitTemplate = rabbitTemplate;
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
            // This is the one outcome in this class that is not a benign, self-resolving race:
            // a real successful payment just collided with something else (almost certainly the
            // stale-order sweep) changing this exact order at the same instant. RabbitMQ will
            // redeliver this event and the retry will simply see the order's true post-conflict
            // state — but if that state turns out to be CANCELLED, this buyer paid for stock that
            // may already have been released to someone else. Logged at error level on purpose:
            // this needs a human to reconcile, not a silent retry.
            log.error("optimistic-lock conflict confirming order {} after a captured payment; will retry on redelivery, "
                    + "but if the order is CANCELLED when it does, this needs manual reconciliation", orderId, ex);
            throw ex;
        }

        if (outcome == null || outcome == OrderOutcome.NOT_FOUND) {
            log.warn("payment outcome received for unknown order {}", orderId);
            return;
        }
        if (outcome == OrderOutcome.ALREADY_PROCESSED) {
            log.debug("order {} already processed, ignoring duplicate CAPTURED delivery", orderId);
            return;
        }

        publishStatusChanged(orderId, outcome.buyerId, "CONFIRMED");
    }

    private void cancelAndReleaseInventory(UUID orderId) {
        OrderOutcome outcome;
        try {
            outcome = transactionTemplate.execute(status -> doCancel(orderId));
        } catch (OptimisticLockingFailureException ex) {
            // Lower stakes than the CAPTURED path: whichever process wins this race still ends
            // up releasing the stock exactly once (see StalePendingOrderSweepJob's identical
            // reasoning), so a redelivered retry resolves this cleanly with no further action.
            log.info("optimistic-lock conflict cancelling order {}; another process resolved it first, will no-op on redelivery", orderId);
            return;
        }

        if (outcome == null || outcome == OrderOutcome.NOT_FOUND || outcome == OrderOutcome.ALREADY_PROCESSED) {
            if (outcome == OrderOutcome.ALREADY_PROCESSED) {
                log.debug("order {} already processed, ignoring duplicate FAILED delivery", orderId);
            } else if (outcome == OrderOutcome.NOT_FOUND) {
                log.warn("payment outcome received for unknown order {}", orderId);
            }
            return;
        }

        for (OrderItem item : outcome.items) {
            // Redis is what actually gated admission at checkout time (see
            // OrderServiceImpl.checkout), so it's the one that has to be released for the unit to
            // become purchasable again — this call, not the Postgres release already committed
            // above, is what makes the stock sellable to someone else again.
            inventoryReservationService.release(item.getProductId(), item.getQuantity());
        }
        publishStatusChanged(orderId, outcome.buyerId, "CANCELLED");
    }

    private OrderOutcome doConfirm(UUID orderId) {
        Order order = orderRepository.findById(orderId).orElse(null);
        if (order == null) {
            return OrderOutcome.NOT_FOUND;
        }
        if (!order.confirm()) {
            return OrderOutcome.ALREADY_PROCESSED;
        }
        creditSellers(order);
        return OrderOutcome.processed(order);
    }

    private OrderOutcome doCancel(UUID orderId) {
        Order order = orderRepository.findById(orderId).orElse(null);
        if (order == null) {
            return OrderOutcome.NOT_FOUND;
        }
        if (!order.cancel()) {
            return OrderOutcome.ALREADY_PROCESSED;
        }
        for (OrderItem item : order.getItems()) {
            productRepository.findById(item.getProductId()).ifPresent(product -> releaseStock(product, item.getQuantity()));
        }
        return OrderOutcome.processed(order);
    }

    private void creditSellers(Order order) {
        Set<UUID> distinctSellerIds =
                order.getItems().stream().map(OrderItem::getSellerId).collect(Collectors.toSet());
        for (UUID sellerId : distinctSellerIds) {
            sellerRepository.findById(sellerId).ifPresent(seller -> {
                seller.recordCompletedOrder();
                sellerRepository.save(seller);
            });
        }
    }

    private void releaseStock(Product product, int quantity) {
        product.release(quantity);
    }

    private void publishStatusChanged(UUID orderId, UUID buyerId, String newStatus) {
        rabbitTemplate.convertAndSend(
                RabbitConfig.ORDER_EXCHANGE, "order.status.changed", new OrderStatusChanged(orderId, buyerId, newStatus));
    }

    private static final class OrderOutcome {
        private static final OrderOutcome NOT_FOUND = new OrderOutcome(null, null);
        private static final OrderOutcome ALREADY_PROCESSED = new OrderOutcome(null, null);

        private final UUID buyerId;
        private final List<OrderItem> items;

        private OrderOutcome(UUID buyerId, List<OrderItem> items) {
            this.buyerId = buyerId;
            this.items = items;
        }

        private static OrderOutcome processed(Order order) {
            return new OrderOutcome(order.getBuyerId(), List.copyOf(order.getItems()));
        }
    }
}
