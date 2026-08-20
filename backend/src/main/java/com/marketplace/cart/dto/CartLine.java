package com.marketplace.cart.dto;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Immutable display snapshot. Checkout reloads the SKU and uses the current authoritative price and
 * stock.
 */
public record CartLine(
    UUID productId,
    UUID variantId,
    String sku,
    String title,
    String variantName,
    String imageUrl,
    BigDecimal unitPrice,
    int quantity) {

  public CartLine(UUID productId, String title, BigDecimal unitPrice, int quantity) {
    this(productId, null, null, title, "Standard", null, unitPrice, quantity);
  }

  public CartLine withQuantity(int newQuantity) {
    return new CartLine(
        productId, variantId, sku, title, variantName, imageUrl, unitPrice, newQuantity);
  }

  public BigDecimal lineTotal() {
    return unitPrice.multiply(BigDecimal.valueOf(quantity));
  }

  public UUID inventoryItemId() {
    return variantId == null ? productId : variantId;
  }
}
