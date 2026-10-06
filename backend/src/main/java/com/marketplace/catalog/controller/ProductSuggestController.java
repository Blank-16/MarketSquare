package com.marketplace.catalog.controller;

import com.marketplace.catalog.dto.ProductSuggestion;
import com.marketplace.catalog.service.ProductSuggestService;
import com.marketplace.common.web.PublicCatalogCache;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping("/api/v1/products")
public class ProductSuggestController {

  private final ProductSuggestService suggestService;
  private final PublicCatalogCache publicCatalogCache;

  public ProductSuggestController(
      ProductSuggestService suggestService, PublicCatalogCache publicCatalogCache) {
    this.suggestService = suggestService;
    this.publicCatalogCache = publicCatalogCache;
  }

  /** Anonymous and identical for every caller, so the CDN may cache it like other catalog reads. */
  @GetMapping("/suggest")
  public ResponseEntity<List<ProductSuggestion>> suggest(
      @RequestParam @Size(max = ProductSuggestService.MAX_QUERY_LENGTH) String q) {
    return publicCatalogCache.shared(suggestService.suggest(q));
  }
}
