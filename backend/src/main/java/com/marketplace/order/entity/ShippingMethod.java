package com.marketplace.order.entity;

import java.math.BigDecimal;

public enum ShippingMethod {
  STANDARD(new BigDecimal("5.99"), "3–7 business days"),
  EXPRESS(new BigDecimal("14.99"), "1–2 business days");

  private final BigDecimal fee;
  private final String estimate;

  ShippingMethod(BigDecimal fee, String estimate) {
    this.fee = fee;
    this.estimate = estimate;
  }

  public BigDecimal fee() {
    return fee;
  }

  public String estimate() {
    return estimate;
  }
}
