package com.marketplace.seller.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SellerRegistrationRequest(@NotBlank @Size(max = 255) String storeName) {}
