package com.marketplace.order.entity;

import com.marketplace.account.entity.Address;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "orders")
public class Order {

  private static final long RETURN_WINDOW_DAYS = 30;

  @Id @GeneratedValue private UUID id;

  @Column(name = "buyer_id", nullable = false)
  private UUID buyerId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private OrderStatus status;

  @Column(nullable = false)
  private BigDecimal total;

  @Column(name = "shipping_fee", nullable = false)
  private BigDecimal shippingFee = BigDecimal.ZERO;

  @Column(nullable = false, precision = 19, scale = 2)
  private BigDecimal discount = BigDecimal.ZERO;

  @Column(name = "coupon_code", length = 40)
  private String couponCode;

  @Column(nullable = false, length = 3)
  private String currency = "USD";

  @Enumerated(EnumType.STRING)
  @Column(name = "shipping_method", length = 20)
  private ShippingMethod shippingMethod;

  @Column(name = "shipping_name", length = 160)
  private String shippingName;

  @Column(name = "shipping_address", columnDefinition = "text")
  private String shippingAddress;

  @Column(name = "tracking_number", length = 120)
  private String trackingNumber;

  @Column(name = "delivered_at")
  private Instant deliveredAt;

  @Column(name = "fulfillment_hold", nullable = false)
  private boolean fulfillmentOnHold;

  @Column(name = "stripe_payment_intent_id")
  private String stripeSessionId;

  /** Prevents concurrent payment, cancellation, and cleanup handlers from overwriting state. */
  @Version private long version;

  @OneToMany(
      mappedBy = "order",
      cascade = CascadeType.ALL,
      orphanRemoval = true,
      fetch = FetchType.LAZY)
  private List<OrderItem> items = new ArrayList<>();

  @CreationTimestamp
  @Column(name = "created_at", updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at")
  private Instant updatedAt;

  protected Order() {
    // JPA
  }

  public Order(UUID buyerId) {
    this.buyerId = buyerId;
    this.status = OrderStatus.PENDING;
    this.total = BigDecimal.ZERO;
  }

  public void addItem(UUID productId, UUID sellerId, BigDecimal unitPrice, int quantity) {
    OrderItem item = new OrderItem(this, productId, sellerId, unitPrice, quantity);
    items.add(item);
    total = total.add(item.lineTotal());
  }

  public void addItem(
      UUID productId,
      UUID variantId,
      UUID sellerId,
      String title,
      String sku,
      BigDecimal unitPrice,
      int quantity) {
    OrderItem item =
        new OrderItem(this, productId, variantId, sellerId, title, sku, unitPrice, quantity);
    items.add(item);
    total = total.add(item.lineTotal());
  }

  public void applyShipping(Address address, ShippingMethod method) {
    shippingMethod = method;
    shippingFee =
        method == ShippingMethod.STANDARD && total.compareTo(new BigDecimal("50.00")) >= 0
            ? BigDecimal.ZERO
            : method.fee();
    total = total.add(shippingFee);
    shippingName = address.getFullName();
    shippingAddress =
        String.join(
            ", ",
            java.util.stream.Stream.of(
                    address.getLineOne(),
                    address.getLineTwo(),
                    address.getCity(),
                    address.getRegion(),
                    address.getPostalCode(),
                    address.getCountryCode())
                .filter(java.util.Objects::nonNull)
                .filter(value -> !value.isBlank())
                .toList());
  }

  public void applyDiscount(BigDecimal amount, String couponCode) {
    if (amount == null || amount.signum() <= 0) {
      return;
    }
    discount = amount.min(total);
    this.couponCode = couponCode;
    total = total.subtract(discount);
  }

  /**
   * Refuses to attach a session to an order that isn't PENDING anymore — without this, an order the
   * stale-order sweep already cancelled could still gain a live, payable Stripe session afterward.
   */
  public boolean attachStripeSession(String sessionId) {
    if (status != OrderStatus.PENDING) {
      return false;
    }
    this.stripeSessionId = sessionId;
    return true;
  }

  /**
   * Only a PENDING order can be confirmed; a duplicate webhook delivery on an already-CONFIRMED
   * order is a no-op.
   */
  public boolean confirm() {
    if (status != OrderStatus.PENDING) {
      return false;
    }
    status = OrderStatus.CONFIRMED;
    return true;
  }

  public boolean cancel() {
    if (status != OrderStatus.PENDING) {
      return false;
    }
    status = OrderStatus.CANCELLED;
    return true;
  }

  public void markDelivered() {
    requireFulfillmentReleased();
    if (status != OrderStatus.SHIPPED
        && status != OrderStatus.PROCESSING
        && status != OrderStatus.CONFIRMED) {
      throw new IllegalStateException("Only an active fulfillment can be delivered");
    }
    status = OrderStatus.DELIVERED;
    deliveredAt = Instant.now();
  }

  public void markProcessing() {
    requireFulfillmentReleased();
    if (status != OrderStatus.CONFIRMED) {
      throw new IllegalStateException("Only a confirmed order can enter processing");
    }
    status = OrderStatus.PROCESSING;
  }

  public void markShipped(String trackingNumber) {
    requireFulfillmentReleased();
    if (status != OrderStatus.CONFIRMED && status != OrderStatus.PROCESSING) {
      throw new IllegalStateException("Only a confirmed or processing order can ship");
    }
    this.trackingNumber = trackingNumber.trim();
    status = OrderStatus.SHIPPED;
  }

  public boolean cancelByBuyer() {
    if (status != OrderStatus.PENDING && status != OrderStatus.CONFIRMED) {
      return false;
    }
    status = OrderStatus.CANCELLED;
    fulfillmentOnHold = false;
    return true;
  }

  public void placeFulfillmentHold() {
    if (status != OrderStatus.CONFIRMED) {
      throw new IllegalStateException("Only a confirmed order can be held for review");
    }
    fulfillmentOnHold = true;
  }

  public void approveFraudReview() {
    if (status != OrderStatus.CONFIRMED || !fulfillmentOnHold) {
      throw new IllegalStateException("The order is not awaiting fraud review");
    }
    fulfillmentOnHold = false;
  }

  public void rejectFraudReview() {
    if (status != OrderStatus.CONFIRMED || !fulfillmentOnHold) {
      throw new IllegalStateException("The order is not awaiting fraud review");
    }
    status = OrderStatus.CANCELLED;
    fulfillmentOnHold = false;
  }

  private void requireFulfillmentReleased() {
    if (fulfillmentOnHold) {
      throw new IllegalStateException("Fraud review must be resolved before fulfillment");
    }
  }

  public boolean requestReturn(Instant requestedAt) {
    if (!canRequestReturn(requestedAt)) {
      return false;
    }
    status = OrderStatus.RETURN_REQUESTED;
    return true;
  }

  public boolean canCancelByBuyer() {
    return status == OrderStatus.PENDING || status == OrderStatus.CONFIRMED;
  }

  public boolean canRequestReturn(Instant requestedAt) {
    return status == OrderStatus.DELIVERED
        && deliveredAt != null
        && !requestedAt.isAfter(deliveredAt.plus(RETURN_WINDOW_DAYS, ChronoUnit.DAYS));
  }

  public void markReturned() {
    if (status != OrderStatus.RETURN_REQUESTED) {
      throw new IllegalStateException("A return must be requested before it is received");
    }
    status = OrderStatus.RETURNED;
  }

  public void markRefunded() {
    if (status != OrderStatus.RETURNED && status != OrderStatus.CANCELLED) {
      throw new IllegalStateException("Only a returned or cancelled order can be refunded");
    }
    status = OrderStatus.REFUNDED;
  }

  public UUID getId() {
    return id;
  }

  public UUID getBuyerId() {
    return buyerId;
  }

  public OrderStatus getStatus() {
    return status;
  }

  public BigDecimal getTotal() {
    return total;
  }

  public BigDecimal getSubtotal() {
    return total.subtract(shippingFee).add(discount);
  }

  public BigDecimal getShippingFee() {
    return shippingFee;
  }

  public BigDecimal getDiscount() {
    return discount;
  }

  public String getCouponCode() {
    return couponCode;
  }

  public String getCurrency() {
    return currency;
  }

  public ShippingMethod getShippingMethod() {
    return shippingMethod;
  }

  public String getShippingName() {
    return shippingName;
  }

  public String getShippingAddress() {
    return shippingAddress;
  }

  public String getTrackingNumber() {
    return trackingNumber;
  }

  public boolean isFulfillmentOnHold() {
    return fulfillmentOnHold;
  }

  public Instant getDeliveredAt() {
    return deliveredAt;
  }

  public Instant getReturnEligibleUntil() {
    return deliveredAt == null ? null : deliveredAt.plus(RETURN_WINDOW_DAYS, ChronoUnit.DAYS);
  }

  public String getStripeSessionId() {
    return stripeSessionId;
  }

  public List<OrderItem> getItems() {
    return items;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }
}
