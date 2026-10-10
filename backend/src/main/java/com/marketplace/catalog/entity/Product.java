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
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.hibernate.Hibernate;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "products")
public class Product {

  private static final int SEARCH_DESCRIPTION_LIMIT = 1000;

  @Id @GeneratedValue private UUID id;

  @Column(name = "seller_id", nullable = false)
  private UUID sellerId;

  @ManyToOne(fetch = FetchType.LAZY)
  private Category category;

  @Column(nullable = false)
  private String title;

  @Column(nullable = false, columnDefinition = "text")
  private String description;

  @Column(nullable = false, length = 120)
  private String brand = "Marketplace Select";

  @Column(nullable = false)
  private BigDecimal price;

  @Column(name = "stock_quantity", nullable = false)
  private int stockQuantity;

  @Column(name = "max_order_quantity")
  private Integer maxOrderQuantity;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private ProductStatus status;

  @Version private long version;

  /**
   * Lower-cased text the keyword search matches against. PostgreSQL recomputes it in a trigger
   * (V31) so SQL-level writes and category renames stay covered; this copy keeps the column
   * populated wherever that trigger does not exist, for example the H2 schema used by repository
   * tests.
   */
  @Column(name = "search_text", nullable = false, columnDefinition = "text")
  private String searchText = "";

  @OneToMany(
      mappedBy = "product",
      cascade = CascadeType.ALL,
      orphanRemoval = true,
      fetch = FetchType.LAZY)
  @OrderBy("displayOrder asc")
  @BatchSize(size = 50)
  private List<ProductImage> images = new ArrayList<>();

  @OneToMany(
      mappedBy = "product",
      cascade = CascadeType.ALL,
      orphanRemoval = true,
      fetch = FetchType.LAZY)
  @OrderBy("price asc")
  @BatchSize(size = 50)
  private List<ProductVariant> variants = new ArrayList<>();

  @CreationTimestamp
  @Column(name = "created_at", updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at")
  private Instant updatedAt;

  protected Product() {
    // JPA
  }

  public Product(
      UUID sellerId,
      Category category,
      String title,
      String description,
      BigDecimal price,
      int stockQuantity) {
    this(sellerId, category, title, description, price, stockQuantity, null);
  }

  public Product(
      UUID sellerId,
      Category category,
      String title,
      String description,
      BigDecimal price,
      int stockQuantity,
      Integer maxOrderQuantity) {
    this.sellerId = sellerId;
    this.category = category;
    this.title = title;
    this.description = description;
    this.price = price;
    this.stockQuantity = stockQuantity;
    this.maxOrderQuantity = maxOrderQuantity;
    this.status = ProductStatus.DRAFT;
  }

  public void publish() {
    this.status = ProductStatus.PUBLISHED;
  }

  public void archive() {
    this.status = ProductStatus.ARCHIVED;
  }

  public void applyUpdate(
      String title,
      String description,
      BigDecimal price,
      int stockQuantity,
      Category category,
      Integer maxOrderQuantity) {
    this.title = title;
    this.description = description;
    this.price = price;
    this.stockQuantity = stockQuantity;
    this.category = category;
    this.maxOrderQuantity = maxOrderQuantity;
  }

  public void applyUpdate(
      String title, String description, BigDecimal price, int stockQuantity, Category category) {
    applyUpdate(title, description, price, stockQuantity, category, this.maxOrderQuantity);
  }

  public void setBrand(String brand) {
    this.brand = brand == null || brand.isBlank() ? "Marketplace Select" : brand.trim();
  }

  public void replaceVariants(List<VariantDefinition> definitions) {
    variants.clear();
    for (VariantDefinition definition : definitions) {
      variants.add(
          new ProductVariant(
              this,
              definition.sku(),
              definition.name(),
              definition.price(),
              definition.compareAtPrice(),
              definition.stockQuantity(),
              definition.attributes()));
    }
    price =
        variants.stream().map(ProductVariant::getPrice).min(BigDecimal::compareTo).orElse(price);
    stockQuantity = variants.stream().mapToInt(ProductVariant::getStockQuantity).sum();
  }

  /**
   * Returns true if the requested quantity was reserved; false means insufficient stock, no
   * mutation applied.
   */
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

  public String getBrand() {
    return brand;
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

  public List<ProductVariant> getVariants() {
    return variants;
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

  public Integer getMaxOrderQuantity() {
    return maxOrderQuantity;
  }

  public void setMaxOrderQuantity(Integer maxOrderQuantity) {
    this.maxOrderQuantity = maxOrderQuantity;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public record VariantDefinition(
      String sku,
      String name,
      BigDecimal price,
      BigDecimal compareAtPrice,
      int stockQuantity,
      java.util.Map<String, String> attributes) {}

  /**
   * Mirrors the V31 trigger for databases without it (the H2 repository tests). PostgreSQL
   * overwrites the value on every write, so an uninitialised lazy category is skipped here rather
   * than loaded in the middle of a flush.
   */
  @PrePersist
  @PreUpdate
  void refreshSearchText() {
    String body = description == null ? "" : description;
    String categoryName =
        category == null || !Hibernate.isInitialized(category) ? "" : category.getName();
    searchText =
        (title
                + " "
                + brand
                + " "
                + categoryName
                + " "
                + body.substring(0, Math.min(body.length(), SEARCH_DESCRIPTION_LIMIT)))
            .toLowerCase(Locale.ROOT);
  }
}
