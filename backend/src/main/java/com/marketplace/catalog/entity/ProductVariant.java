package com.marketplace.catalog.entity;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(
    name = "product_variants",
    uniqueConstraints = @UniqueConstraint(name = "uk_product_variants_sku", columnNames = "sku"))
public class ProductVariant {

  @Id @GeneratedValue private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "product_id", nullable = false)
  private Product product;

  @Column(nullable = false, length = 80)
  private String sku;

  @Column(nullable = false, length = 160)
  private String name;

  @Column(nullable = false, precision = 19, scale = 2)
  private BigDecimal price;

  @Column(name = "compare_at_price", precision = 19, scale = 2)
  private BigDecimal compareAtPrice;

  @Column(name = "stock_quantity", nullable = false)
  private int stockQuantity;

  @ElementCollection(fetch = FetchType.EAGER)
  @CollectionTable(
      name = "product_variant_attributes",
      joinColumns = @JoinColumn(name = "variant_id"))
  @MapKeyColumn(name = "attribute_name", length = 80)
  @Column(name = "attribute_value", nullable = false, length = 160)
  private Map<String, String> attributes = new LinkedHashMap<>();

  @Version private long version;

  protected ProductVariant() {}

  ProductVariant(
      Product product,
      String sku,
      String name,
      BigDecimal price,
      BigDecimal compareAtPrice,
      int stockQuantity,
      Map<String, String> attributes) {
    this.product = product;
    this.sku = sku.trim().toUpperCase();
    this.name = name.trim();
    this.price = price;
    this.compareAtPrice = compareAtPrice;
    this.stockQuantity = stockQuantity;
    this.attributes.putAll(attributes == null ? Map.of() : attributes);
  }

  public UUID getId() {
    return id;
  }

  public Product getProduct() {
    return product;
  }

  public String getSku() {
    return sku;
  }

  public String getName() {
    return name;
  }

  public BigDecimal getPrice() {
    return price;
  }

  public BigDecimal getCompareAtPrice() {
    return compareAtPrice;
  }

  public int getStockQuantity() {
    return stockQuantity;
  }

  public Map<String, String> getAttributes() {
    return Map.copyOf(attributes);
  }
}
