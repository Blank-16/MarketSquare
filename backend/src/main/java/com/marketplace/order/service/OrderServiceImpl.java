package com.marketplace.order.service;

import com.marketplace.cart.dto.CartLine;
import com.marketplace.cart.dto.CartResponse;
import com.marketplace.cart.service.CartService;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.service.InventoryReservationService;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.OwnershipViolationException;
import com.marketplace.common.exception.PaymentInitiationException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.web.PageableSupport;
import com.marketplace.order.dto.OrderItemResponse;
import com.marketplace.order.dto.OrderResponse;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderItem;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.repository.OrderRepository;
import com.marketplace.payment.service.StripeCheckoutResult;
import com.marketplace.payment.service.StripeCheckoutService;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Deliberately not class-level {@code @Transactional}. See DESIGN.md, "Handling concurrent sales
 * at scale": wrapping the whole checkout in one transaction means a Postgres row lock on the
 * contended product would be held for the entire duration of the synchronous Stripe API call —
 * turning a sub-millisecond lock into a multi-hundred-millisecond one, which collapses throughput
 * under real contention. Every phase below is deliberately scoped to be as short as possible, and
 * the one phase that leaves the process (Stripe) deliberately holds no lock and no DB connection
 * while it's in flight.
 */
@Service
public class OrderServiceImpl implements OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderServiceImpl.class);

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final CartService cartService;
    private final StripeCheckoutService stripeCheckoutService;
    private final InventoryReservationService inventoryReservationService;
    private final TransactionTemplate transactionTemplate;

    public OrderServiceImpl(
            OrderRepository orderRepository,
            ProductRepository productRepository,
            CartService cartService,
            StripeCheckoutService stripeCheckoutService,
            InventoryReservationService inventoryReservationService,
            PlatformTransactionManager transactionManager) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.cartService = cartService;
        this.stripeCheckoutService = stripeCheckoutService;
        this.inventoryReservationService = inventoryReservationService;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Override
    public OrderResponse checkout(UUID buyerId) {
        CartResponse cart = cartService.getCart(buyerId);
        if (cart.items().isEmpty()) {
            throw new ConflictException("CART_EMPTY", "Cannot check out an empty cart");
        }

        reserveAllOrThrow(cart.items());

        Order order;
        try {
            order = createOrderAndDecrementLedger(buyerId, cart.items());
        } catch (RuntimeException ex) {
            releaseReservations(cart.items());
            throw ex;
        }

        StripeCheckoutResult checkoutResult;
        try {
            checkoutResult = stripeCheckoutService.createCheckoutSession(
                    order.getId(), order.getTotal(), "Marketplace order " + order.getId());
        } catch (RuntimeException ex) {
            compensateFailedCheckout(order.getId(), cart.items());
            throw new PaymentInitiationException(
                    "Could not start payment for this order; your stock reservation has been released, please try again");
        }

        attachStripeSession(order.getId(), checkoutResult.sessionId());
        clearCartBestEffort(buyerId, order.getId());
        return fetchResponseInShortTransaction(order.getId(), checkoutResult.checkoutUrl());
    }

    @Override
    @Transactional(readOnly = true)
    public OrderResponse getById(UUID orderId, UUID buyerId) {
        Order order = findOwnedOrder(orderId, buyerId);
        return toResponse(order, null);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<OrderResponse> findByBuyer(UUID buyerId, OrderStatus status, Pageable pageable) {
        Pageable cappedPageable = PageableSupport.capped(pageable);
        Page<Order> orders = status == null
                ? orderRepository.findByBuyerId(buyerId, cappedPageable)
                : orderRepository.findByBuyerIdAndStatus(buyerId, status, cappedPageable);
        return orders.map(order -> toResponse(order, null));
    }

    @Override
    public void markDelivered(UUID orderId) {
        transactionTemplate.executeWithoutResult(status -> {
            Order order = orderRepository.findById(orderId)
                    .orElseThrow(() -> new ResourceNotFoundException("ORDER_NOT_FOUND", "Order " + orderId + " does not exist"));
            order.markDelivered();
        });
    }

    private void reserveAllOrThrow(List<CartLine> lines) {
        List<CartLine> reserved = new ArrayList<>();
        for (CartLine line : lines) {
            if (!inventoryReservationService.reserve(line.productId(), line.quantity())) {
                releaseReservations(reserved);
                throw new ConflictException("INSUFFICIENT_STOCK", "Product " + line.productId() + " does not have enough stock");
            }
            reserved.add(line);
        }
    }

    private void releaseReservations(List<CartLine> lines) {
        for (CartLine line : lines) {
            inventoryReservationService.release(line.productId(), line.quantity());
        }
    }

    private Order createOrderAndDecrementLedger(UUID buyerId, List<CartLine> lines) {
        return transactionTemplate.execute(status -> {
            Order order = new Order(buyerId);
            for (CartLine line : lines) {
                int updated = productRepository.decrementStock(line.productId(), line.quantity());
                if (updated == 0) {
                    // Redis said yes but Postgres disagrees — a drift bug, not a normal outcome,
                    // since Redis is the admission gate now. Loud on purpose: this should page
                    // someone, not fail quietly as an ordinary out-of-stock response.
                    log.error("inventory drift: Redis reserved product {} but Postgres decrement affected 0 rows", line.productId());
                    throw new ConflictException("INSUFFICIENT_STOCK", "Product " + line.productId() + " does not have enough stock");
                }
                UUID sellerId = productRepository.findById(line.productId())
                        .orElseThrow(() -> new ResourceNotFoundException("PRODUCT_NOT_FOUND", "Product " + line.productId() + " does not exist"))
                        .getSellerId();
                order.addItem(line.productId(), sellerId, line.unitPrice(), line.quantity());
            }
            return orderRepository.save(order);
        });
    }

    private void attachStripeSession(UUID orderId, String stripeSessionId) {
        transactionTemplate.executeWithoutResult(status -> {
            Order order = orderRepository.findById(orderId)
                    .orElseThrow(() -> new ResourceNotFoundException("ORDER_NOT_FOUND", "Order " + orderId + " does not exist"));
            boolean attached = order.attachStripeSession(stripeSessionId);
            if (!attached) {
                // The order was cancelled out from under us — almost certainly by
                // StalePendingOrderSweepJob, meaning Phase 3's Stripe call took long enough that
                // the order looked abandoned. Stripe already has a live, payable session for it
                // that this order will now never record; a production deployment would also call
                // Stripe here to expire that session so the buyer can't complete a payment for
                // stock that's already been released back to sale. Logged at error level because
                // this needs an operator's attention, not because the application is broken.
                log.error(
                        "order {} was cancelled before its Stripe session {} could be attached; "
                                + "that session is now orphaned and should be expired",
                        orderId,
                        stripeSessionId);
            }
        });
    }

    /**
     * Undoes Phase 1 and Phase 2 when Stripe never gets a session created at all — distinct from
     * {@link com.marketplace.order.saga.CheckoutSagaOrchestrator}'s compensation, which undoes a
     * reservation after a session existed but the buyer's payment failed. This path never left a
     * live Stripe session behind to worry about, so there's nothing for the saga to do here.
     *
     * <p>Gates the release on actually winning the cancellation (mirroring
     * CheckoutSagaOrchestrator's pattern), not on unconditionally releasing and cancelling after
     * the fact — the latter double-releases stock if this order was already cancelled by another
     * process in the meantime (e.g. the stale-order sweep, if this call is ever delayed long
     * enough to overlap it). Order.cancel()'s in-memory PENDING check handles a *sequential*
     * double-call safely; Order.version (see the entity) is what makes two genuinely concurrent
     * transactions each believing they "won" actually impossible rather than just unlikely.
     */
    private void compensateFailedCheckout(UUID orderId, List<CartLine> lines) {
        boolean wonCancellation = Boolean.TRUE.equals(transactionTemplate.execute(status -> {
            Order order = orderRepository.findById(orderId).orElse(null);
            if (order == null) {
                return false;
            }
            boolean cancelled = order.cancel();
            if (cancelled) {
                for (CartLine line : lines) {
                    productRepository.findById(line.productId()).ifPresent(product -> product.release(line.quantity()));
                }
            }
            return cancelled;
        }));

        if (wonCancellation) {
            releaseReservations(lines);
        } else {
            log.warn("order {} was already cancelled by another process; not double-releasing its reserved stock", orderId);
        }
    }

    private void clearCartBestEffort(UUID buyerId, UUID orderId) {
        try {
            cartService.clear(buyerId);
        } catch (RuntimeException ex) {
            log.warn("failed to clear cart for buyer {} after order {} was placed; leaving it for the next write", buyerId, orderId, ex);
        }
    }

    private Order findOwnedOrder(UUID orderId, UUID buyerId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("ORDER_NOT_FOUND", "Order " + orderId + " does not exist"));
        if (!order.getBuyerId().equals(buyerId)) {
            throw new OwnershipViolationException("Buyer does not own order " + orderId);
        }
        return order;
    }

    private OrderResponse fetchResponseInShortTransaction(UUID orderId, String checkoutUrl) {
        return transactionTemplate.execute(status -> {
            Order order = orderRepository.findById(orderId)
                    .orElseThrow(() -> new ResourceNotFoundException("ORDER_NOT_FOUND", "Order " + orderId + " does not exist"));
            return toResponse(order, checkoutUrl);
        });
    }

    private OrderResponse toResponse(Order order, String checkoutUrl) {
        return new OrderResponse(
                order.getId(),
                order.getStatus().name(),
                order.getTotal(),
                order.getItems().stream()
                        .map(item -> new OrderItemResponse(item.getProductId(), item.getSellerId(), item.getUnitPrice(), item.getQuantity()))
                        .toList(),
                checkoutUrl,
                order.getCreatedAt());
    }
}
