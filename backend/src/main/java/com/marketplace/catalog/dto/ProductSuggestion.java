package com.marketplace.catalog.dto;

import java.math.BigDecimal;
import java.util.UUID;

/** Minimal projection for search-as-you-type; the full {@link ProductResponse} is far larger. */
public record ProductSuggestion(UUID id, String title, BigDecimal price, String imageUrl) {}
