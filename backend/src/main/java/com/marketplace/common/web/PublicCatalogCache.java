package com.marketplace.common.web;

import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

/**
 * Wraps successful anonymous catalog reads with shared-cache directives so CDN and browser caches
 * can absorb repeated requests. Only handlers that return public data call this; errors and
 * personalised responses keep Spring Security's default {@code no-store} headers.
 */
@Component
public class PublicCatalogCache {

  private final CacheControl cacheControl;

  public PublicCatalogCache(
      @Value("${marketplace.http-cache.browser-max-age-seconds:10}") long browserMaxAgeSeconds,
      @Value("${marketplace.http-cache.shared-max-age-seconds:30}") long sharedMaxAgeSeconds,
      @Value("${marketplace.http-cache.stale-while-revalidate-seconds:60}")
          long staleWhileRevalidateSeconds,
      @Value("${marketplace.http-cache.stale-if-error-seconds:300}") long staleIfErrorSeconds) {
    this.cacheControl =
        CacheControl.maxAge(browserMaxAgeSeconds, TimeUnit.SECONDS)
            .cachePublic()
            .sMaxAge(sharedMaxAgeSeconds, TimeUnit.SECONDS)
            .staleWhileRevalidate(staleWhileRevalidateSeconds, TimeUnit.SECONDS)
            .staleIfError(staleIfErrorSeconds, TimeUnit.SECONDS);
  }

  public <T> ResponseEntity<T> shared(T body) {
    return ResponseEntity.ok().cacheControl(cacheControl).body(body);
  }
}
