package com.marketplace.cart.dto;

import java.math.BigDecimal;
import java.util.List;

public record CartResponse(
    List<CartLine> items,
    BigDecimal subtotal,
    BigDecimal discount,
    BigDecimal total,
    String couponCode) {

  public CartResponse(List<CartLine> items, BigDecimal total) {
    this(items, total, BigDecimal.ZERO, total, null);
  }
}
