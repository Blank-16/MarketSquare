package com.marketplace.account.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "addresses")
public class Address {

  @Id @GeneratedValue private UUID id;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(nullable = false, length = 40)
  private String label;

  @Column(name = "full_name", nullable = false, length = 160)
  private String fullName;

  @Column(name = "line_one", nullable = false, length = 240)
  private String lineOne;

  @Column(name = "line_two", length = 240)
  private String lineTwo;

  @Column(nullable = false, length = 120)
  private String city;

  @Column(nullable = false, length = 120)
  private String region;

  @Column(name = "postal_code", nullable = false, length = 32)
  private String postalCode;

  @Column(name = "country_code", nullable = false, length = 2)
  private String countryCode;

  @Column(nullable = false, length = 32)
  private String phone;

  @Column(name = "is_default", nullable = false)
  private boolean defaultAddress;

  @CreationTimestamp
  @Column(name = "created_at", updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at")
  private Instant updatedAt;

  protected Address() {}

  public Address(
      UUID userId,
      String label,
      String fullName,
      String lineOne,
      String lineTwo,
      String city,
      String region,
      String postalCode,
      String countryCode,
      String phone,
      boolean defaultAddress) {
    this.userId = userId;
    update(
        label,
        fullName,
        lineOne,
        lineTwo,
        city,
        region,
        postalCode,
        countryCode,
        phone,
        defaultAddress);
  }

  public void update(
      String label,
      String fullName,
      String lineOne,
      String lineTwo,
      String city,
      String region,
      String postalCode,
      String countryCode,
      String phone,
      boolean defaultAddress) {
    this.label = label.trim();
    this.fullName = fullName.trim();
    this.lineOne = lineOne.trim();
    this.lineTwo = lineTwo == null || lineTwo.isBlank() ? null : lineTwo.trim();
    this.city = city.trim();
    this.region = region.trim();
    this.postalCode = postalCode.trim();
    this.countryCode = countryCode.trim().toUpperCase();
    this.phone = phone.trim();
    this.defaultAddress = defaultAddress;
  }

  public void makeDefault() {
    defaultAddress = true;
  }

  public UUID getId() {
    return id;
  }

  public UUID getUserId() {
    return userId;
  }

  public String getLabel() {
    return label;
  }

  public String getFullName() {
    return fullName;
  }

  public String getLineOne() {
    return lineOne;
  }

  public String getLineTwo() {
    return lineTwo;
  }

  public String getCity() {
    return city;
  }

  public String getRegion() {
    return region;
  }

  public String getPostalCode() {
    return postalCode;
  }

  public String getCountryCode() {
    return countryCode;
  }

  public String getPhone() {
    return phone;
  }

  public boolean isDefaultAddress() {
    return defaultAddress;
  }
}
