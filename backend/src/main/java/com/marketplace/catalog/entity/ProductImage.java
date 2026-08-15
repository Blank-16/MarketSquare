package com.marketplace.catalog.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "product_images")
public class ProductImage {

    @Id
    @GeneratedValue
    private UUID id;

    @ManyToOne
    private Product product;

    @Column(nullable = false)
    private String url;

    @Column(name = "display_order", nullable = false)
    private short displayOrder;

    protected ProductImage() {
        // JPA
    }

    public ProductImage(Product product, String url, short displayOrder) {
        this.product = product;
        this.url = url;
        this.displayOrder = displayOrder;
    }

    public UUID getId() {
        return id;
    }

    public String getUrl() {
        return url;
    }

    public short getDisplayOrder() {
        return displayOrder;
    }
}
