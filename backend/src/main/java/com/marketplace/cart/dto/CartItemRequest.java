package com.marketplace.cart.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record CartItemRequest(
    @NotNull UUID productId, UUID variantId, @Min(1) @Max(99) int quantity) {

  public CartItemRequest(UUID productId, int quantity) {
    this(productId, null, quantity);
  }
}
