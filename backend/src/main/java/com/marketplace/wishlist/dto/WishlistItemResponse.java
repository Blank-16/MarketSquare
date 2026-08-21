package com.marketplace.wishlist.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record WishlistItemResponse(
    UUID productId,
    String title,
    BigDecimal price,
    String imageUrl,
    boolean inStock,
    Instant addedAt) {}
