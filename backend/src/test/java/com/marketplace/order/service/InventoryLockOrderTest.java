package com.marketplace.order.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.marketplace.cart.dto.CartLine;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class InventoryLockOrderTest {

  private static CartLine line(UUID productId, UUID variantId) {
    return new CartLine(productId, variantId, "SKU", "Title", "Variant", null, BigDecimal.TEN, 1);
  }

  @Test
  void everyPermutationOfACartLocksInTheSameSequence() {
    UUID p1 = UUID.fromString("00000000-0000-0000-0000-000000000001");
    UUID p2 = UUID.fromString("00000000-0000-0000-0000-000000000002");
    UUID v1 = UUID.fromString("00000000-0000-0000-0000-0000000000a1");
    UUID v2 = UUID.fromString("00000000-0000-0000-0000-0000000000a2");
    List<CartLine> cart = List.of(line(p2, null), line(p1, v2), line(p1, v1));

    List<CartLine> expected = InventoryLockOrder.sorted(cart);
    List<CartLine> shuffled = new ArrayList<>(cart);
    for (int i = 0; i < 6; i++) {
      Collections.rotate(shuffled, 1);
      assertThat(InventoryLockOrder.sorted(shuffled)).isEqualTo(expected);
    }
    assertThat(expected).extracting(CartLine::productId).containsExactly(p1, p1, p2);
    assertThat(expected.get(0).variantId()).isEqualTo(v1);
    assertThat(expected.get(1).variantId()).isEqualTo(v2);
  }

  @Test
  void lineWithoutAVariantSortsBeforeVariantsOfTheSameProduct() {
    UUID product = UUID.randomUUID();
    CartLine withVariant = line(product, UUID.randomUUID());
    CartLine withoutVariant = line(product, null);

    assertThat(InventoryLockOrder.sorted(List.of(withVariant, withoutVariant)))
        .containsExactly(withoutVariant, withVariant);
  }

  @Test
  void theBuyersLineOrderIsNotMutated() {
    List<CartLine> cart =
        List.of(
            line(UUID.fromString("00000000-0000-0000-0000-000000000009"), null),
            line(UUID.fromString("00000000-0000-0000-0000-000000000001"), null));

    InventoryLockOrder.sorted(cart);

    assertThat(cart.get(0).productId().toString()).endsWith("9");
  }
}
