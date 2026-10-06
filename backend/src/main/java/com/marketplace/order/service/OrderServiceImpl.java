package com.marketplace.order.service;

import com.marketplace.account.entity.Address;
import com.marketplace.account.service.AddressService;
import com.marketplace.cart.dto.CartLine;
import com.marketplace.cart.dto.CartResponse;
import com.marketplace.cart.service.CartService;
import com.marketplace.catalog.entity.ProductStatus;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.repository.ProductVariantRepository;
import com.marketplace.catalog.service.InventoryReservationService;
import com.marketplace.common.config.RabbitConfig;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.OwnershipViolationException;
import com.marketplace.common.exception.PaymentInitiationException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.common.web.PageableSupport;
import com.marketplace.fraud.service.FraudReviewLifecycle;
import com.marketplace.order.dto.CheckoutRequest;
import com.marketplace.order.dto.OrderItemResponse;
import com.marketplace.order.dto.OrderResponse;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderItem;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.entity.ShippingMethod;
import com.marketplace.order.event.OrderStatusChanged;
import com.marketplace.order.repository.OrderRepository;
import com.marketplace.payment.service.StripeCheckoutResult;
import com.marketplace.payment.service.StripeCheckoutService;
import com.marketplace.seller.repository.SellerRepository;
import java.time.Instant;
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

/** Coordinates short checkout transactions without holding database resources across Stripe I/O. */
@Service
public class OrderServiceImpl implements OrderService {

  private static final Logger log = LoggerFactory.getLogger(OrderServiceImpl.class);

  private final OrderRepository orderRepository;
  private final ProductRepository productRepository;
  private final ProductVariantRepository productVariantRepository;
  private final CartService cartService;
  private final StripeCheckoutService stripeCheckoutService;
  private final InventoryReservationService inventoryReservationService;
  private final TransactionTemplate transactionTemplate;
  private final AddressService addressService;
  private final SellerRepository sellerRepository;
  private final DomainEventPublisher eventPublisher;
  private final FraudReviewLifecycle fraudReviewLifecycle;

  public OrderServiceImpl(
      OrderRepository orderRepository,
      ProductRepository productRepository,
      ProductVariantRepository productVariantRepository,
      CartService cartService,
      StripeCheckoutService stripeCheckoutService,
      InventoryReservationService inventoryReservationService,
      AddressService addressService,
      SellerRepository sellerRepository,
      DomainEventPublisher eventPublisher,
      FraudReviewLifecycle fraudReviewLifecycle,
      PlatformTransactionManager transactionManager) {
    this.orderRepository = orderRepository;
    this.productRepository = productRepository;
    this.productVariantRepository = productVariantRepository;
    this.cartService = cartService;
    this.stripeCheckoutService = stripeCheckoutService;
    this.inventoryReservationService = inventoryReservationService;
    this.addressService = addressService;
    this.sellerRepository = sellerRepository;
    this.eventPublisher = eventPublisher;
    this.fraudReviewLifecycle = fraudReviewLifecycle;
    this.transactionTemplate = new TransactionTemplate(transactionManager);
  }

  @Override
  public OrderResponse checkout(UUID buyerId) {
    return checkout(buyerId, null);
  }

  @Override
  public OrderResponse checkout(UUID buyerId, CheckoutRequest request) {
    CartResponse cart = cartService.getCart(buyerId);
    if (cart.items().isEmpty()) {
      throw new ConflictException("CART_EMPTY", "Cannot check out an empty cart");
    }

    List<CartLine> currentLines = loadAuthoritativeCartLines(cart.items());
    boolean priceChanged =
        java.util.stream.IntStream.range(0, cart.items().size())
            .anyMatch(
                index ->
                    cart.items()
                            .get(index)
                            .unitPrice()
                            .compareTo(currentLines.get(index).unitPrice())
                        != 0);
    if (priceChanged) {
      cartService.synchronizePrices(buyerId, cart.items(), currentLines);
      throw new ConflictException(
          "CART_PRICE_CHANGED", "One or more prices changed; review your cart before checkout");
    }
    CartResponse checkoutCart =
        new CartResponse(
            currentLines, cart.subtotal(), cart.discount(), cart.total(), cart.couponCode());

    Address address =
        request == null || request.addressId() == null
            ? null
            : addressService.requireOwned(buyerId, request.addressId());
    ShippingMethod shippingMethod =
        request == null || request.shippingMethod() == null
            ? ShippingMethod.STANDARD
            : request.shippingMethod();

    reserveAllOrThrow(checkoutCart.items());

    Order order;
    try {
      order =
          createOrderAndDecrementLedger(
              buyerId,
              checkoutCart.items(),
              checkoutCart.discount(),
              checkoutCart.couponCode(),
              address,
              shippingMethod);
    } catch (RuntimeException ex) {
      releaseReservations(checkoutCart.items());
      throw ex;
    }

    StripeCheckoutResult checkoutResult;
    try {
      checkoutResult =
          stripeCheckoutService.createCheckoutSession(
              order.getId(), order.getTotal(), "Marketplace order " + order.getId());
    } catch (RuntimeException ex) {
      compensateFailedCheckout(order.getId(), checkoutCart.items());
      throw new PaymentInitiationException(
          "Could not start payment for this order; your stock reservation has been released, please"
              + " try again");
    }

    if (!attachStripeSession(order.getId(), checkoutResult.sessionId())) {
      try {
        stripeCheckoutService.expireCheckoutSession(checkoutResult.sessionId());
      } catch (RuntimeException ex) {
        log.error(
            "failed to expire orphaned Stripe session {} for cancelled order {}",
            checkoutResult.sessionId(),
            order.getId(),
            ex);
      }
      throw new PaymentInitiationException(
          "The order expired before payment could start; no stock was reserved");
    }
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
    Page<Order> orders =
        status == null
            ? orderRepository.findByBuyerId(buyerId, cappedPageable)
            : orderRepository.findByBuyerIdAndStatus(buyerId, status, cappedPageable);
    return orders.map(order -> toResponse(order, null));
  }

  @Override
  @Transactional(readOnly = true)
  public Page<OrderResponse> findBySeller(UUID sellerUserId, Pageable pageable) {
    UUID sellerId =
        sellerRepository
            .findByUserId(sellerUserId)
            .orElseThrow(
                () ->
                    new ConflictException(
                        "SELLER_PROFILE_REQUIRED",
                        "Register a seller profile before viewing seller orders"))
            .getId();
    return orderRepository
        .findBySellerId(sellerId, PageableSupport.capped(pageable))
        .map(order -> toSellerResponse(order, sellerId));
  }

  @Override
  @Transactional(readOnly = true)
  public Page<OrderResponse> findAll(Pageable pageable) {
    return orderRepository
        .findAll(PageableSupport.capped(pageable))
        .map(order -> toResponse(order, null));
  }

  @Override
  public void markDelivered(UUID orderId) {
    mutateOrder(orderId, Order::markDelivered);
  }

  @Override
  public void markProcessing(UUID orderId) {
    mutateOrder(orderId, Order::markProcessing);
  }

  @Override
  public void markShipped(UUID orderId, String trackingNumber) {
    mutateOrder(orderId, order -> order.markShipped(trackingNumber));
  }

  @Override
  public void cancel(UUID orderId, UUID buyerId) {
    OrderCancellation cancellation =
        transactionTemplate.execute(
            status -> {
              Order order = findOwnedOrder(orderId, buyerId);
              boolean captured = order.getStatus() == OrderStatus.CONFIRMED;
              if (!order.cancelByBuyer()) {
                throw new ConflictException(
                    "ORDER_NOT_CANCELLABLE", "This order can no longer be cancelled");
              }
              fraudReviewLifecycle.closeForOrderCancellation(orderId);
              releaseDatabaseStock(order.getItems());
              publishStatusChanged(order);
              return new OrderCancellation(
                  captured, order.getStripeSessionId(), List.copyOf(order.getItems()));
            });
    if (cancellation == null) {
      return;
    }
    cancellation
        .items()
        .forEach(
            item ->
                inventoryReservationService.releaseOnce(
                    inventoryItemId(item), item.getQuantity(), orderId));
    if (cancellation.paymentCaptured()) {
      stripeCheckoutService.refund(orderId);
      mutateOrder(orderId, Order::markRefunded);
    } else if (cancellation.stripeSessionId() != null) {
      stripeCheckoutService.expireCheckoutSession(cancellation.stripeSessionId());
    }
  }

  @Override
  public void requestReturn(UUID orderId, UUID buyerId) {
    transactionTemplate.executeWithoutResult(
        status -> {
          Order order = findOwnedOrder(orderId, buyerId);
          Instant requestedAt = Instant.now();
          if (!order.requestReturn(requestedAt)) {
            String message =
                order.getStatus() == OrderStatus.DELIVERED
                    ? "The 30-day return window for this order has closed"
                    : "Only delivered orders can be returned";
            throw new ConflictException("RETURN_NOT_ALLOWED", message);
          }
          publishStatusChanged(order);
        });
  }

  @Override
  public void acceptReturn(UUID orderId) {
    mutateOrder(orderId, Order::markReturned);
  }

  @Override
  public void refund(UUID orderId) {
    transactionTemplate.executeWithoutResult(
        status -> {
          Order order =
              orderRepository
                  .findById(orderId)
                  .orElseThrow(
                      () ->
                          new ResourceNotFoundException(
                              "ORDER_NOT_FOUND", "Order " + orderId + " does not exist"));
          if (order.getStatus() != OrderStatus.RETURNED
              && order.getStatus() != OrderStatus.CANCELLED) {
            throw new ConflictException(
                "ORDER_NOT_REFUNDABLE", "Only a returned or cancelled order can be refunded");
          }
        });
    stripeCheckoutService.refund(orderId);
    mutateOrder(orderId, Order::markRefunded);
  }

  private void reserveAllOrThrow(List<CartLine> lines) {
    List<CartLine> reserved = new ArrayList<>();
    for (CartLine line : lines) {
      if (!inventoryReservationService.reserve(line.inventoryItemId(), line.quantity())) {
        releaseReservations(reserved);
        throw new ConflictException(
            "INSUFFICIENT_STOCK", "SKU " + line.inventoryItemId() + " does not have enough stock");
      }
      reserved.add(line);
    }
  }

  private List<CartLine> loadAuthoritativeCartLines(List<CartLine> lines) {
    return lines.stream()
        .map(
            line -> {
              var product =
                  productRepository
                      .findById(line.productId())
                      .filter(candidate -> candidate.getStatus() == ProductStatus.PUBLISHED)
                      .orElseThrow(
                          () ->
                              new ConflictException(
                                  "PRODUCT_NOT_AVAILABLE",
                                  "A product in your cart is no longer available"));
              if (line.variantId() == null) {
                return new CartLine(
                    line.productId(),
                    null,
                    line.sku(),
                    product.getTitle(),
                    line.variantName(),
                    line.imageUrl(),
                    product.getPrice(),
                    line.quantity(),
                    line.stockQuantity(),
                    line.maxOrderQuantity());
              }
              var variant =
                  productVariantRepository
                      .findByIdAndProductId(line.variantId(), line.productId())
                      .orElseThrow(
                          () ->
                              new ConflictException(
                                  "VARIANT_NOT_AVAILABLE",
                                  "A product option in your cart is no longer available"));
              return new CartLine(
                  line.productId(),
                  variant.getId(),
                  variant.getSku(),
                  product.getTitle(),
                  variant.getName(),
                  line.imageUrl(),
                  variant.getPrice(),
                  line.quantity(),
                  variant.getStockQuantity(),
                  product.getMaxOrderQuantity());
            })
        .toList();
  }

  private void releaseReservations(List<CartLine> lines) {
    for (CartLine line : lines) {
      inventoryReservationService.release(line.inventoryItemId(), line.quantity());
    }
  }

  private Order createOrderAndDecrementLedger(
      UUID buyerId,
      List<CartLine> lines,
      java.math.BigDecimal discount,
      String couponCode,
      Address address,
      ShippingMethod shippingMethod) {
    return transactionTemplate.execute(
        status -> {
          Order order = new Order(buyerId);
          // Lock inventory in a single global order so carts sharing a product cannot deadlock.
          for (CartLine line : InventoryLockOrder.sorted(lines)) {
            decrementInventory(line);
          }
          for (CartLine line : lines) {
            var product =
                productRepository
                    .findById(line.productId())
                    .orElseThrow(
                        () ->
                            new ResourceNotFoundException(
                                "PRODUCT_NOT_FOUND",
                                "Product " + line.productId() + " does not exist"));
            order.addItem(
                line.productId(),
                line.variantId(),
                product.getSellerId(),
                line.title(),
                line.sku(),
                line.unitPrice(),
                line.quantity());
          }
          order.applyDiscount(discount, couponCode);
          if (address != null) {
            order.applyShipping(address, shippingMethod);
          }
          return orderRepository.save(order);
        });
  }

  /**
   * Product row first, then the variant row, so every checkout acquires locks in the same order.
   */
  private void decrementInventory(CartLine line) {
    if (line.variantId() == null) {
      if (productRepository.decrementStock(line.productId(), line.quantity()) == 0) {
        log.error(
            "inventory drift: Redis reserved SKU {} but Postgres decrement affected 0 rows",
            line.inventoryItemId());
        throw new ConflictException(
            "INSUFFICIENT_STOCK", "Product " + line.productId() + " does not have enough stock");
      }
      return;
    }
    if (productRepository.decrementStock(line.productId(), line.quantity()) == 0) {
      log.error(
          "aggregate inventory drift for product {} while decrementing SKU {}",
          line.productId(),
          line.variantId());
      throw new ConflictException(
          "INSUFFICIENT_STOCK", "Product " + line.productId() + " does not have enough stock");
    }
    if (productVariantRepository.decrementStock(line.variantId(), line.quantity()) == 0) {
      log.error(
          "inventory drift: Redis reserved SKU {} but Postgres decrement affected 0 rows",
          line.inventoryItemId());
      throw new ConflictException(
          "INSUFFICIENT_STOCK", "Product " + line.productId() + " does not have enough stock");
    }
  }

  private boolean attachStripeSession(UUID orderId, String stripeSessionId) {
    return Boolean.TRUE.equals(
        transactionTemplate.execute(
            status -> {
              Order order =
                  orderRepository
                      .findById(orderId)
                      .orElseThrow(
                          () ->
                              new ResourceNotFoundException(
                                  "ORDER_NOT_FOUND", "Order " + orderId + " does not exist"));
              return order.attachStripeSession(stripeSessionId);
            }));
  }

  /** Releases inventory only when this transaction wins the order-cancellation transition. */
  private void compensateFailedCheckout(UUID orderId, List<CartLine> lines) {
    boolean wonCancellation =
        Boolean.TRUE.equals(
            transactionTemplate.execute(
                status -> {
                  Order order = orderRepository.findById(orderId).orElse(null);
                  if (order == null) {
                    return false;
                  }
                  boolean cancelled = order.cancel();
                  if (cancelled) {
                    for (CartLine line : lines) {
                      productRepository
                          .findById(line.productId())
                          .ifPresent(product -> product.release(line.quantity()));
                      if (line.variantId() != null) {
                        productVariantRepository.releaseStock(line.variantId(), line.quantity());
                      }
                    }
                    publishStatusChanged(order);
                  }
                  return cancelled;
                }));

    if (wonCancellation) {
      lines.forEach(
          line ->
              inventoryReservationService.releaseOnce(
                  line.inventoryItemId(), line.quantity(), orderId));
    } else {
      log.warn(
          "order {} was already cancelled by another process; not double-releasing its reserved"
              + " stock",
          orderId);
    }
  }

  private void clearCartBestEffort(UUID buyerId, UUID orderId) {
    try {
      cartService.clear(buyerId);
    } catch (RuntimeException ex) {
      log.warn(
          "failed to clear cart for buyer {} after order {} was placed; leaving it for the next"
              + " write",
          buyerId,
          orderId,
          ex);
    }
  }

  private Order findOwnedOrder(UUID orderId, UUID buyerId) {
    Order order =
        orderRepository
            .findById(orderId)
            .orElseThrow(
                () ->
                    new ResourceNotFoundException(
                        "ORDER_NOT_FOUND", "Order " + orderId + " does not exist"));
    if (!order.getBuyerId().equals(buyerId)) {
      throw new OwnershipViolationException("Buyer does not own order " + orderId);
    }
    return order;
  }

  private OrderResponse fetchResponseInShortTransaction(UUID orderId, String checkoutUrl) {
    return transactionTemplate.execute(
        status -> {
          Order order =
              orderRepository
                  .findById(orderId)
                  .orElseThrow(
                      () ->
                          new ResourceNotFoundException(
                              "ORDER_NOT_FOUND", "Order " + orderId + " does not exist"));
          return toResponse(order, checkoutUrl);
        });
  }

  private OrderResponse toResponse(Order order, String checkoutUrl) {
    return new OrderResponse(
        order.getId(),
        order.getStatus().name(),
        order.getSubtotal(),
        order.getDiscount(),
        order.getShippingFee(),
        order.getTotal(),
        order.getCurrency(),
        order.getCouponCode(),
        order.getItems().stream()
            .map(
                item ->
                    new OrderItemResponse(
                        item.getProductId(),
                        item.getVariantId(),
                        item.getSellerId(),
                        item.getTitleSnapshot(),
                        item.getSkuSnapshot(),
                        item.getUnitPrice(),
                        item.getQuantity()))
            .toList(),
        order.getShippingMethod() == null ? null : order.getShippingMethod().name(),
        order.getShippingName(),
        order.getShippingAddress(),
        order.getTrackingNumber(),
        order.getDeliveredAt(),
        order.getReturnEligibleUntil(),
        order.canCancelByBuyer(),
        order.canRequestReturn(Instant.now()),
        order.isFulfillmentOnHold(),
        checkoutUrl,
        order.getCreatedAt());
  }

  private OrderResponse toSellerResponse(Order order, UUID sellerId) {
    List<OrderItemResponse> sellerItems =
        order.getItems().stream()
            .filter(item -> item.getSellerId().equals(sellerId))
            .map(
                item ->
                    new OrderItemResponse(
                        item.getProductId(),
                        item.getVariantId(),
                        item.getSellerId(),
                        item.getTitleSnapshot(),
                        item.getSkuSnapshot(),
                        item.getUnitPrice(),
                        item.getQuantity()))
            .toList();
    java.math.BigDecimal sellerSubtotal =
        sellerItems.stream()
            .map(item -> item.unitPrice().multiply(java.math.BigDecimal.valueOf(item.quantity())))
            .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
    return new OrderResponse(
        order.getId(),
        order.getStatus().name(),
        sellerSubtotal,
        java.math.BigDecimal.ZERO,
        java.math.BigDecimal.ZERO,
        sellerSubtotal,
        order.getCurrency(),
        null,
        sellerItems,
        order.getShippingMethod() == null ? null : order.getShippingMethod().name(),
        order.getShippingName(),
        order.getShippingAddress(),
        order.getTrackingNumber(),
        order.getDeliveredAt(),
        order.getReturnEligibleUntil(),
        false,
        false,
        order.isFulfillmentOnHold(),
        null,
        order.getCreatedAt());
  }

  private void mutateOrder(UUID orderId, java.util.function.Consumer<Order> mutation) {
    transactionTemplate.executeWithoutResult(
        status -> {
          Order order =
              orderRepository
                  .findById(orderId)
                  .orElseThrow(
                      () ->
                          new ResourceNotFoundException(
                              "ORDER_NOT_FOUND", "Order " + orderId + " does not exist"));
          try {
            mutation.accept(order);
            publishStatusChanged(order);
          } catch (IllegalStateException ex) {
            throw new ConflictException("INVALID_ORDER_TRANSITION", ex.getMessage());
          }
        });
  }

  private void releaseDatabaseStock(List<OrderItem> items) {
    for (OrderItem item : items) {
      productRepository
          .findById(item.getProductId())
          .ifPresent(product -> product.release(item.getQuantity()));
      if (item.getVariantId() != null) {
        productVariantRepository.releaseStock(item.getVariantId(), item.getQuantity());
      }
    }
  }

  private UUID inventoryItemId(OrderItem item) {
    return item.getVariantId() == null ? item.getProductId() : item.getVariantId();
  }

  private void publishStatusChanged(Order order) {
    eventPublisher.publish(
        RabbitConfig.ORDER_EXCHANGE,
        "order.status.changed",
        new OrderStatusChanged(order.getId(), order.getBuyerId(), order.getStatus().name()));
  }

  private record OrderCancellation(
      boolean paymentCaptured, String stripeSessionId, List<OrderItem> items) {}
}
