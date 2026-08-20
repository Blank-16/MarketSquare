package com.marketplace.promotion.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "promotions")
public class Promotion {

  @Id @GeneratedValue private UUID id;

  @Column(nullable = false, unique = true, length = 40)
  private String code;

  @Column(nullable = false, length = 160)
  private String name;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private PromotionType type;

  @Column(name = "discount_value", nullable = false, precision = 19, scale = 2)
  private BigDecimal value;

  @Column(name = "minimum_subtotal", nullable = false, precision = 19, scale = 2)
  private BigDecimal minimumSubtotal;

  @Column(name = "starts_at", nullable = false)
  private Instant startsAt;

  @Column(name = "ends_at", nullable = false)
  private Instant endsAt;

  @Column(nullable = false)
  private boolean active;

  protected Promotion() {}

  public Promotion(
      String code,
      String name,
      PromotionType type,
      BigDecimal value,
      BigDecimal minimumSubtotal,
      Instant startsAt,
      Instant endsAt,
      boolean active) {
    update(code, name, type, value, minimumSubtotal, startsAt, endsAt, active);
  }

  public void update(
      String code,
      String name,
      PromotionType type,
      BigDecimal value,
      BigDecimal minimumSubtotal,
      Instant startsAt,
      Instant endsAt,
      boolean active) {
    this.code = code.trim().toUpperCase();
    this.name = name.trim();
    this.type = type;
    this.value = value;
    this.minimumSubtotal = minimumSubtotal;
    this.startsAt = startsAt;
    this.endsAt = endsAt;
    this.active = active;
  }

  public boolean isEligible(BigDecimal subtotal, Instant now) {
    return active
        && !now.isBefore(startsAt)
        && now.isBefore(endsAt)
        && subtotal.compareTo(minimumSubtotal) >= 0;
  }

  public BigDecimal discount(BigDecimal subtotal) {
    BigDecimal calculated =
        type == PromotionType.PERCENT
            ? subtotal.multiply(value).divide(BigDecimal.valueOf(100))
            : value;
    return calculated.min(subtotal).setScale(2, java.math.RoundingMode.HALF_UP);
  }

  public UUID getId() {
    return id;
  }

  public String getCode() {
    return code;
  }

  public String getName() {
    return name;
  }

  public PromotionType getType() {
    return type;
  }

  public BigDecimal getValue() {
    return value;
  }

  public BigDecimal getMinimumSubtotal() {
    return minimumSubtotal;
  }

  public Instant getStartsAt() {
    return startsAt;
  }

  public Instant getEndsAt() {
    return endsAt;
  }

  public boolean isActive() {
    return active;
  }
}
