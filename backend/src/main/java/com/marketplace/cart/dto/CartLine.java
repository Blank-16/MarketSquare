package com.marketplace.cart.dto;

import java.math.BigDecimal;
import java.util.UUID;

/** Snapshot taken at add-to-cart time; price does not track live product-price changes, by design (see DESIGN.md). */
public record CartLine(UUID productId, String title, BigDecimal unitPrice, int quantity) {

    public CartLine withQuantity(int newQuantity) {
        return new CartLine(productId, title, unitPrice, newQuantity);
    }

    public BigDecimal lineTotal() {
        return unitPrice.multiply(BigDecimal.valueOf(quantity));
    }
}
