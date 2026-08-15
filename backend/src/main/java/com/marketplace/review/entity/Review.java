package com.marketplace.review.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(name = "reviews")
public class Review {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(name = "buyer_id", nullable = false)
    private UUID buyerId;

    @Column(name = "order_item_id", nullable = false)
    private UUID orderItemId;

    @Column(nullable = false)
    private short rating;

    @Column(columnDefinition = "text")
    private String comment;

    @Column(name = "verified_purchase", nullable = false)
    private boolean verifiedPurchase;

    @Enumerated(EnumType.STRING)
    @Column(name = "moderation_status", nullable = false)
    private ModerationStatus moderationStatus;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    protected Review() {
        // JPA
    }

    public Review(UUID productId, UUID buyerId, UUID orderItemId, short rating, String comment) {
        this.productId = productId;
        this.buyerId = buyerId;
        this.orderItemId = orderItemId;
        this.rating = rating;
        this.comment = comment;
        this.verifiedPurchase = true;
        this.moderationStatus = ModerationStatus.APPROVED;
    }

    public UUID getId() {
        return id;
    }

    public UUID getProductId() {
        return productId;
    }

    public UUID getBuyerId() {
        return buyerId;
    }

    public short getRating() {
        return rating;
    }

    public String getComment() {
        return comment;
    }

    public boolean isVerifiedPurchase() {
        return verifiedPurchase;
    }

    public ModerationStatus getModerationStatus() {
        return moderationStatus;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
