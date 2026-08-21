package com.marketplace.seller.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record SellerResponse(
    UUID id, String storeName, String status, BigDecimal averageRating, int totalOrders) {}
