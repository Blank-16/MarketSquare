package com.marketplace.catalog.service;

import com.marketplace.catalog.dto.CategoryResponse;
import com.marketplace.catalog.dto.ProductResponse;
import com.marketplace.catalog.service.CatalogReadCache.PopularKey;
import com.marketplace.catalog.service.CatalogReadCache.SearchKey;
import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

/**
 * Entry point for anonymous catalog reads. It sits in front of the transactional services, so a
 * cache hit never opens a transaction or borrows a database connection. Deep pages and unusual page
 * sizes bypass the cache to keep the key space bounded.
 */
@Service
public class CatalogQueryService {

  private static final int MAX_CACHED_PAGE = 20;
  private static final int MAX_CACHED_PAGE_SIZE = 100;

  private final ProductService productService;
  private final CategoryService categoryService;
  private final CatalogReadCache cache;

  public CatalogQueryService(
      ProductService productService, CategoryService categoryService, CatalogReadCache cache) {
    this.productService = productService;
    this.categoryService = categoryService;
    this.cache = cache;
  }

  public Page<ProductResponse> search(
      UUID sellerId,
      UUID categoryId,
      BigDecimal minPrice,
      BigDecimal maxPrice,
      String keyword,
      Pageable pageable) {
    if (pageable.getPageNumber() > MAX_CACHED_PAGE
        || pageable.getPageSize() > MAX_CACHED_PAGE_SIZE) {
      return productService.search(sellerId, categoryId, minPrice, maxPrice, keyword, pageable);
    }
    String normalizedKeyword =
        keyword == null || keyword.isBlank() ? null : keyword.trim().toLowerCase(Locale.ROOT);
    SearchKey key =
        new SearchKey(
            sellerId,
            categoryId,
            minPrice,
            maxPrice,
            normalizedKeyword,
            pageable.getPageNumber(),
            pageable.getPageSize(),
            pageable.getSort().toString());
    return cache.search(
        key,
        () -> productService.search(sellerId, categoryId, minPrice, maxPrice, keyword, pageable));
  }

  public List<ProductResponse> popular(UUID categoryId, int limit) {
    return cache.popular(
        new PopularKey(categoryId, limit), () -> productService.findPopular(categoryId, limit));
  }

  /** Anonymous product view. Owner and draft views go through {@link ProductService} directly. */
  public ProductResponse publicProduct(UUID productId) {
    return cache.product(productId, () -> productService.getById(productId, null));
  }

  public List<CategoryResponse> categories() {
    return cache.categories(categoryService::listAll);
  }

  public void productChanged(UUID productId) {
    cache.evictAfterProductWrite(productId);
  }
}
