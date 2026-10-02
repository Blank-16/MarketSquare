package com.marketplace.catalog.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record ProductUpdateRequest(
    @NotBlank @Size(max = 255) String title,
    @NotBlank @Size(max = 20_000) String description,
    @NotNull @DecimalMin(value = "0.0", inclusive = true) @Digits(integer = 8, fraction = 2)
        BigDecimal price,
    @Min(0) int stockQuantity,
    @NotNull UUID categoryId,
    @Size(max = 12) List<@Size(max = 2_048) @Pattern(regexp = "https://\\S+") String> imageUrls,
    @Size(max = 120) String brand,
    @Size(max = 100) List<@jakarta.validation.Valid ProductVariantRequest> variants,
    @Min(1) Integer maxOrderQuantity) {

  public ProductUpdateRequest(
      String title,
      String description,
      BigDecimal price,
      int stockQuantity,
      UUID categoryId,
      List<String> imageUrls,
      String brand,
      List<ProductVariantRequest> variants) {
    this(title, description, price, stockQuantity, categoryId, imageUrls, brand, variants, null);
  }

  public ProductUpdateRequest(
      String title,
      String description,
      BigDecimal price,
      int stockQuantity,
      UUID categoryId,
      List<String> imageUrls) {
    this(title, description, price, stockQuantity, categoryId, imageUrls, null, null, null);
  }
}
