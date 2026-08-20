package com.marketplace.order.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "order_items")
public class OrderItem {

  @Id @GeneratedValue private UUID id;

  @ManyToOne(fetch = FetchType.LAZY)
  private Order order;

  @Column(name = "product_id", nullable = false)
  private UUID productId;

  @Column(name = "variant_id")
  private UUID variantId;

  @Column(name = "title_snapshot", nullable = false, length = 255)
  private String titleSnapshot;

  @Column(name = "sku_snapshot", length = 80)
  private String skuSnapshot;

  @Column(name = "seller_id", nullable = false)
  private UUID sellerId;

  @Column(name = "unit_price", nullable = false)
  private BigDecimal unitPrice;

  @Column(nullable = false)
  private int quantity;

  protected OrderItem() {
    // JPA
  }

  public OrderItem(Order order, UUID productId, UUID sellerId, BigDecimal unitPrice, int quantity) {
    this(order, productId, null, sellerId, "Product", null, unitPrice, quantity);
  }

  public OrderItem(
      Order order,
      UUID productId,
      UUID variantId,
      UUID sellerId,
      String titleSnapshot,
      String skuSnapshot,
      BigDecimal unitPrice,
      int quantity) {
    this.order = order;
    this.productId = productId;
    this.variantId = variantId;
    this.sellerId = sellerId;
    this.titleSnapshot = titleSnapshot;
    this.skuSnapshot = skuSnapshot;
    this.unitPrice = unitPrice;
    this.quantity = quantity;
  }

  public UUID getId() {
    return id;
  }

  public UUID getProductId() {
    return productId;
  }

  public UUID getSellerId() {
    return sellerId;
  }

  public UUID getVariantId() {
    return variantId;
  }

  public String getTitleSnapshot() {
    return titleSnapshot;
  }

  public String getSkuSnapshot() {
    return skuSnapshot;
  }

  public BigDecimal getUnitPrice() {
    return unitPrice;
  }

  public int getQuantity() {
    return quantity;
  }

  public BigDecimal lineTotal() {
    return unitPrice.multiply(BigDecimal.valueOf(quantity));
  }
}
