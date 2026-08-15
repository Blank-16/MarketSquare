package com.marketplace.catalog.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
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
@Table(name = "products")
public class Product {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "seller_id", nullable = false)
    private UUID sellerId;

    @ManyToOne(fetch = FetchType.LAZY)
    private Category category;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String description;

    @Column(nullable = false)
    private BigDecimal price;

    @Column(name = "stock_quantity", nullable = false)
    private int stockQuantity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ProductStatus status;

    @Version
    private long version;

    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("displayOrder asc")
    private List<ProductImage> images = new ArrayList<>();

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private Instant updatedAt;

    protected Product() {
        // JPA
    }

    public Product(UUID sellerId, Category category, String title, String description, BigDecimal price, int stockQuantity) {
        this.sellerId = sellerId;
        this.category = category;
        this.title = title;
        this.description = description;
        this.price = price;
        this.stockQuantity = stockQuantity;
        this.status = ProductStatus.DRAFT;
    }

    public void publish() {
        this.status = ProductStatus.PUBLISHED;
    }

    public void archive() {
        this.status = ProductStatus.ARCHIVED;
    }

    public void applyUpdate(String title, String description, BigDecimal price, int stockQuantity, Category category) {
        this.title = title;
        this.description = description;
        this.price = price;
        this.stockQuantity = stockQuantity;
        this.category = category;
    }

    /** Returns true if the requested quantity was reserved; false means insufficient stock, no mutation applied. */
    public boolean tryReserve(int quantity) {
        if (stockQuantity < quantity) {
            return false;
        }
        stockQuantity -= quantity;
        return true;
    }

    public void release(int quantity) {
        stockQuantity += quantity;
    }

    public UUID getId() {
        return id;
    }

    public UUID getSellerId() {
        return sellerId;
    }

    public Category getCategory() {
        return category;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public int getStockQuantity() {
        return stockQuantity;
    }

    public ProductStatus getStatus() {
        return status;
    }

    public List<ProductImage> getImages() {
        return images;
    }

    public void addImage(String url, short displayOrder) {
        images.add(new ProductImage(this, url, displayOrder));
    }

    /** Full replace, not a merge — orphanRemoval on the images collection deletes the old rows. */
    public void replaceImages(List<String> imageUrls) {
        images.clear();
        short order = 0;
        for (String url : imageUrls) {
            addImage(url, order++);
        }
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
