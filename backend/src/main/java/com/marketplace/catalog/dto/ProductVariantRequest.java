package com.marketplace.catalog.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.Map;

public record ProductVariantRequest(
    @NotBlank @Size(max = 80) @Pattern(regexp = "[A-Za-z0-9][A-Za-z0-9._-]*") String sku,
    @NotBlank @Size(max = 160) String name,
    @NotNull @DecimalMin(value = "0.0", inclusive = true) @Digits(integer = 17, fraction = 2)
        BigDecimal price,
    @DecimalMin(value = "0.0", inclusive = true) @Digits(integer = 17, fraction = 2)
        BigDecimal compareAtPrice,
    @Min(0) int stockQuantity,
    @Size(max = 20)
        Map<@NotBlank @Size(max = 80) String, @NotBlank @Size(max = 160) String> attributes) {

  @AssertTrue(message = "Compare-at price must be greater than or equal to the selling price")
  public boolean isPricingValid() {
    return compareAtPrice == null || price == null || compareAtPrice.compareTo(price) >= 0;
  }
}
