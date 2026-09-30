package com.marketplace.catalog.service;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.marketplace.catalog.dto.CategoryResponse;
import com.marketplace.catalog.dto.ProductResponse;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.cache.CaffeineCacheMetrics;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Component;

/**
 * Per-instance read-through cache for anonymous catalog queries. Concurrent misses for the same key
 * share one database load, so a CDN edge location that expires many entries at once cannot fan out
 * into duplicate queries. Entries live for seconds, which bounds staleness on instances that did
 * not perform a write; the writing instance evicts immediately.
 */
@Component
public class CatalogReadCache {

  private static final String CATEGORIES_KEY = "all";

  private final Cache<UUID, ProductResponse> products;
  private final Cache<SearchKey, Page<ProductResponse>> searches;
  private final Cache<PopularKey, List<ProductResponse>> popular;
  private final Cache<String, List<CategoryResponse>> categories;

  public CatalogReadCache(
      MeterRegistry meterRegistry,
      @Value("${marketplace.catalog-cache.product-ttl-seconds:10}") long productTtlSeconds,
      @Value("${marketplace.catalog-cache.search-ttl-seconds:15}") long searchTtlSeconds,
      @Value("${marketplace.catalog-cache.popular-ttl-seconds:30}") long popularTtlSeconds,
      @Value("${marketplace.catalog-cache.categories-ttl-seconds:60}") long categoriesTtlSeconds,
      @Value("${marketplace.catalog-cache.max-products:20000}") long maxProducts,
      @Value("${marketplace.catalog-cache.max-searches:5000}") long maxSearches) {
    this.products = build(meterRegistry, "products", productTtlSeconds, maxProducts);
    this.searches = build(meterRegistry, "searches", searchTtlSeconds, maxSearches);
    this.popular = build(meterRegistry, "popular", popularTtlSeconds, 500);
    this.categories = build(meterRegistry, "categories", categoriesTtlSeconds, 1);
  }

  private static <K, V> Cache<K, V> build(
      MeterRegistry meterRegistry, String name, long ttlSeconds, long maximumSize) {
    Cache<K, V> cache =
        Caffeine.newBuilder()
            .maximumSize(maximumSize)
            .expireAfterWrite(Duration.ofSeconds(ttlSeconds))
            .recordStats()
            .build();
    return CaffeineCacheMetrics.monitor(meterRegistry, cache, "catalog." + name);
  }

  public ProductResponse product(UUID productId, Supplier<ProductResponse> loader) {
    return products.get(productId, key -> loader.get());
  }

  public Page<ProductResponse> search(SearchKey key, Supplier<Page<ProductResponse>> loader) {
    return searches.get(key, ignored -> loader.get());
  }

  public List<ProductResponse> popular(PopularKey key, Supplier<List<ProductResponse>> loader) {
    return popular.get(key, ignored -> loader.get());
  }

  public List<CategoryResponse> categories(Supplier<List<CategoryResponse>> loader) {
    return categories.get(CATEGORIES_KEY, ignored -> loader.get());
  }

  /** Drops the product and every list that may contain it. Call after a committed write. */
  public void evictAfterProductWrite(UUID productId) {
    if (productId != null) {
      products.invalidate(productId);
    }
    searches.invalidateAll();
    popular.invalidateAll();
  }

  /**
   * Cache identity of a search. Prices are normalised so 10 and 10.00 share an entry, and the
   * keyword is lower-cased because the query itself matches case-insensitively.
   */
  public record SearchKey(
      UUID sellerId,
      UUID categoryId,
      BigDecimal minPrice,
      BigDecimal maxPrice,
      String keyword,
      int page,
      int size,
      String sort) {

    public SearchKey {
      minPrice = minPrice == null ? null : minPrice.stripTrailingZeros();
      maxPrice = maxPrice == null ? null : maxPrice.stripTrailingZeros();
    }
  }

  public record PopularKey(UUID categoryId, int limit) {}
}
