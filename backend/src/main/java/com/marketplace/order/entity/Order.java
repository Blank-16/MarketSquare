package com.marketplace.order.entity;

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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "orders")
public class Order {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "buyer_id", nullable = false)
    private UUID buyerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private OrderStatus status;

    @Column(nullable = false)
    private BigDecimal total;

    @Column(name = "stripe_payment_intent_id")
    private String stripeSessionId;

    /**
     * Three independent processes can each try to cancel or confirm the same order — the
     * synchronous checkout request itself (if Stripe initiation fails), the async saga reacting
     * to a payment webhook, and the stale-order sweep. The in-memory PENDING guards on confirm()/
     * cancel() below stop a *sequential* double-application, but only real database-level
     * concurrency control stops two transactions that both load this row before either commits —
     * both would see PENDING in memory and both would believe they "won." This is what makes that
     * actually impossible instead of just unlikely: Hibernate increments this on every UPDATE and
     * the second-to-commit transaction gets a genuine OptimisticLockException, not a silent race.
     */
    @Version
    private long version;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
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

    /** Refuses to attach a session to an order that isn't PENDING anymore — without this, an order the stale-order sweep already cancelled could still gain a live, payable Stripe session afterward. */
    public boolean attachStripeSession(String sessionId) {
        if (status != OrderStatus.PENDING) {
            return false;
        }
        this.stripeSessionId = sessionId;
        return true;
    }

    /** Only a PENDING order can be confirmed; a duplicate webhook delivery on an already-CONFIRMED order is a no-op. */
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
        status = OrderStatus.DELIVERED;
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
