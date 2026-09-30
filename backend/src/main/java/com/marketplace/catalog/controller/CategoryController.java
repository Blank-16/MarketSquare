package com.marketplace.catalog.controller;

import com.marketplace.catalog.dto.CategoryResponse;
import com.marketplace.catalog.service.CatalogQueryService;
import com.marketplace.common.web.PublicCatalogCache;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/categories")
public class CategoryController {

  private final CatalogQueryService catalogQueryService;
  private final PublicCatalogCache publicCatalogCache;

  public CategoryController(
      CatalogQueryService catalogQueryService, PublicCatalogCache publicCatalogCache) {
    this.catalogQueryService = catalogQueryService;
    this.publicCatalogCache = publicCatalogCache;
  }

  @GetMapping
  public ResponseEntity<List<CategoryResponse>> listAll() {
    return publicCatalogCache.shared(catalogQueryService.categories());
  }
}
