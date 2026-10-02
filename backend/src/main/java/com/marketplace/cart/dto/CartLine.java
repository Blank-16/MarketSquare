package com.marketplace.cart.dto;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Immutable display snapshot. Checkout reloads the SKU and uses the current authoritative price and
 * stock. {@code stockQuantity} and {@code maxOrderQuantity} are hints captured when the line was
 * last written so the UI can clamp quantity steppers; the server revalidates every mutation.
 */
public record CartLine(
    UUID productId,
    UUID variantId,
    String sku,
    String title,
    String variantName,
    String imageUrl,
    BigDecimal unitPrice,
    int quantity,
    Integer stockQuantity,
    Integer maxOrderQuantity) {

  public CartLine(
      UUID productId,
      UUID variantId,
      String sku,
      String title,
      String variantName,
      String imageUrl,
      BigDecimal unitPrice,
      int quantity) {
    this(productId, variantId, sku, title, variantName, imageUrl, unitPrice, quantity, null, null);
  }

  public CartLine(UUID productId, String title, BigDecimal unitPrice, int quantity) {
    this(productId, null, null, title, "Standard", null, unitPrice, quantity);
  }

  public CartLine withQuantity(int newQuantity) {
    return new CartLine(
        productId,
        variantId,
        sku,
        title,
        variantName,
        imageUrl,
        unitPrice,
        newQuantity,
        stockQuantity,
        maxOrderQuantity);
  }

  public CartLine withInventory(Integer newStockQuantity, Integer newMaxOrderQuantity) {
    return new CartLine(
        productId,
        variantId,
        sku,
        title,
        variantName,
        imageUrl,
        unitPrice,
        quantity,
        newStockQuantity,
        newMaxOrderQuantity);
  }

  public BigDecimal lineTotal() {
    return unitPrice.multiply(BigDecimal.valueOf(quantity));
  }

  public UUID inventoryItemId() {
    return variantId == null ? productId : variantId;
  }
}
