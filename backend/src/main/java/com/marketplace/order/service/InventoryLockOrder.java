package com.marketplace.order.service;

import com.marketplace.cart.dto.CartLine;
import java.util.Comparator;
import java.util.List;

/**
 * Defines the order in which checkout locks inventory rows. Every transaction that sorts the same
 * way acquires locks in the same global sequence, which rules out lock cycles between carts.
 */
final class InventoryLockOrder {

  private static final Comparator<CartLine> BY_PRODUCT_THEN_VARIANT =
      Comparator.comparing(CartLine::productId)
          .thenComparing(CartLine::variantId, Comparator.nullsFirst(Comparator.naturalOrder()));

  private InventoryLockOrder() {}

  /** Returns a sorted copy; the buyer's own line order is left untouched. */
  static List<CartLine> sorted(List<CartLine> lines) {
    return lines.stream().sorted(BY_PRODUCT_THEN_VARIANT).toList();
  }
}
