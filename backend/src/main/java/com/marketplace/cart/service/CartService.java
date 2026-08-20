package com.marketplace.cart.service;

import com.marketplace.cart.dto.CartLine;
import com.marketplace.cart.dto.CartResponse;
import java.util.List;
import java.util.UUID;

public interface CartService {

  CartResponse addItem(UUID buyerId, UUID productId, int quantity);

  CartResponse addItem(UUID buyerId, UUID productId, UUID variantId, int quantity);

  CartResponse removeItem(UUID buyerId, UUID lineId);

  CartResponse updateQuantity(UUID buyerId, UUID lineId, int quantity);

  CartResponse getCart(UUID buyerId);

  CartResponse applyCoupon(UUID buyerId, String code);

  CartResponse removeCoupon(UUID buyerId);

  void synchronizePrices(UUID buyerId, List<CartLine> expected, List<CartLine> repriced);

  void clear(UUID buyerId);
}
