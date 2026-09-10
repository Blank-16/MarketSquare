package com.marketplace.common.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;

class PublicCatalogCacheTest {

  @Test
  void sharedResponsesAreCacheableByCdnAndBrowser() {
    PublicCatalogCache cache = new PublicCatalogCache(10, 30, 60, 300);

    ResponseEntity<String> response = cache.shared("catalog");

    assertThat(response.getBody()).isEqualTo("catalog");
    assertThat(response.getHeaders().getFirst(HttpHeaders.CACHE_CONTROL))
        .contains("max-age=10")
        .contains("public")
        .contains("s-maxage=30")
        .contains("stale-while-revalidate=60")
        .contains("stale-if-error=300");
  }
}
