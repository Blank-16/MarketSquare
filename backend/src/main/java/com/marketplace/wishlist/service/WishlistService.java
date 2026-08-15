package com.marketplace.wishlist.service;

import com.marketplace.wishlist.dto.WishlistItemResponse;
import java.util.List;
import java.util.UUID;

public interface WishlistService {

    List<WishlistItemResponse> add(UUID buyerId, UUID productId);

    List<WishlistItemResponse> remove(UUID buyerId, UUID productId);

    List<WishlistItemResponse> list(UUID buyerId);
}
