package com.marketplace.cart.service;

import com.marketplace.cart.dto.CartResponse;
import java.util.UUID;

public interface CartService {

    CartResponse addItem(UUID buyerId, UUID productId, int quantity);

    CartResponse removeItem(UUID buyerId, UUID productId);

    CartResponse getCart(UUID buyerId);

    void clear(UUID buyerId);
}
