package com.marketplace.order.service;

import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.service.InventoryReservationService;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderItem;
import com.marketplace.order.entity.OrderStatus;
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

/**
 * Safety net for a specific, narrow gap that {@link OrderServiceImpl}'s phased checkout design
 * deliberately accepts: if the process crashes between Phase 2 (order created, stock committed
 * in both Redis and Postgres) and Phase 3 (the Stripe API call), the order is left PENDING with
 * no Stripe session ever attached — and with no session, Stripe's webhook has nothing to fire
 * against, so nothing will ever move that order out of PENDING on its own. This existed as a
 * trade-off the moment checkout stopped being one all-or-nothing transaction; a single bundled
 * transaction is more crash-resilient by construction; it just can't hold a lock across an
 * external call at scale. See DESIGN.md, "Handling concurrent sales at scale".
 *
 * <p>The threshold is minutes, not seconds — Phase 3/4 normally complete within the same request,
 * so anything still open this long past its Phase 2 commit is not "still in progress," it's stuck.
 */
@Component
public class StalePendingOrderSweepJob {

    private static final Logger log = LoggerFactory.getLogger(StalePendingOrderSweepJob.class);
    private static final long SWEEP_INTERVAL_MILLIS = 5 * 60 * 1000;
    private static final long STALE_AFTER_MINUTES = 10;

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final InventoryReservationService inventoryReservationService;
    private final TransactionTemplate transactionTemplate;

    public StalePendingOrderSweepJob(
            OrderRepository orderRepository,
            ProductRepository productRepository,
            InventoryReservationService inventoryReservationService,
            PlatformTransactionManager transactionManager) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.inventoryReservationService = inventoryReservationService;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Scheduled(fixedRate = SWEEP_INTERVAL_MILLIS)
    public void sweep() {
        Instant threshold = Instant.now().minus(STALE_AFTER_MINUTES, ChronoUnit.MINUTES);
        List<Order> staleOrders = orderRepository.findByStatusAndStripeSessionIdIsNullAndCreatedAtBefore(OrderStatus.PENDING, threshold);

        int released = 0;
        for (Order order : staleOrders) {
            if (releaseOneStaleOrder(order.getId())) {
                released++;
            }
        }

        if (!staleOrders.isEmpty()) {
            log.warn("stale-pending sweep: released {} of {} candidate orders", released, staleOrders.size());
        }
    }

    /**
     * Each order gets its own short transaction rather than one transaction for the whole batch —
     * if a single order in the batch has genuinely been claimed by another process at the same
     * moment (see Order.version), that shows up as an OptimisticLockingFailureException on just
     * that one order's commit. Isolating the transaction per order means that conflict can't roll
     * back the cleanup already done for every other legitimately-stale order in the same run.
     */
    private boolean releaseOneStaleOrder(UUID orderId) {
        List<OrderItem> releasedItems;
        try {
            releasedItems = transactionTemplate.execute(status -> {
                Order order = orderRepository.findById(orderId).orElse(null);
                if (order == null || !order.cancel()) {
                    return null;
                }
                for (OrderItem item : order.getItems()) {
                    productRepository.findById(item.getProductId()).ifPresent(product -> product.release(item.getQuantity()));
                }
                log.warn("released stale PENDING order {} with no Stripe session ({} minutes old)", orderId, STALE_AFTER_MINUTES);
                return List.copyOf(order.getItems());
            });
        } catch (OptimisticLockingFailureException ex) {
            // Another process committed a status change for this exact order between this sweep
            // reading it and trying to commit its own cancellation — genuinely rare, but this is
            // what makes it a normal, handled outcome instead of a failed scheduled-task run.
            // Whichever process won already left the order in a correct, resolved state.
            log.info("order {} was concurrently resolved by another process during the stale-order sweep; skipping", orderId);
            return false;
        }

        if (releasedItems == null) {
            return false;
        }

        for (OrderItem item : releasedItems) {
            inventoryReservationService.release(item.getProductId(), item.getQuantity());
        }
        return true;
    }
}
