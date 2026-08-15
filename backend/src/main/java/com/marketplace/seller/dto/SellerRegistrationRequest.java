package com.marketplace.seller.dto;

import jakarta.validation.constraints.NotBlank;

public record SellerRegistrationRequest(@NotBlank String storeName) {}
