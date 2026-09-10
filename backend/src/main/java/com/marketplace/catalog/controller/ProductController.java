package com.marketplace.catalog.controller;

import com.marketplace.catalog.dto.ProductRequest;
import com.marketplace.catalog.dto.ProductResponse;
import com.marketplace.catalog.dto.ProductUpdateRequest;
import com.marketplace.catalog.service.ProductService;
import com.marketplace.common.web.PublicCatalogCache;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping("/api/v1/products")
public class ProductController {

  private static final int DEFAULT_POPULAR_LIMIT = 8;

  private final ProductService productService;
  private final PublicCatalogCache publicCatalogCache;

  public ProductController(ProductService productService, PublicCatalogCache publicCatalogCache) {
    this.productService = productService;
    this.publicCatalogCache = publicCatalogCache;
  }

  @GetMapping
  public ResponseEntity<Page<ProductResponse>> search(
      @RequestParam(required = false) UUID sellerId,
      @RequestParam(required = false) UUID categoryId,
      @RequestParam(required = false) @DecimalMin("0.00") BigDecimal minPrice,
      @RequestParam(required = false) @DecimalMin("0.00") BigDecimal maxPrice,
      @RequestParam(required = false) @Size(max = 120) String q,
      @PageableDefault(size = 20) Pageable pageable) {
    return publicCatalogCache.shared(
        productService.search(sellerId, categoryId, minPrice, maxPrice, q, pageable));
  }

  @GetMapping("/popular")
  public ResponseEntity<List<ProductResponse>> popular(
      @RequestParam(required = false) UUID categoryId,
      @RequestParam(defaultValue = "" + DEFAULT_POPULAR_LIMIT) int limit) {
    return publicCatalogCache.shared(productService.findPopular(categoryId, limit));
  }

  @GetMapping("/mine")
  public Page<ProductResponse> mine(
      @AuthenticationPrincipal UUID userId, @PageableDefault(size = 20) Pageable pageable) {
    return productService.findBySeller(userId, pageable);
  }

  @GetMapping("/{id}")
  public ResponseEntity<ProductResponse> getById(
      @PathVariable UUID id, Authentication authentication) {
    UUID requesterId = extractUserId(authentication);
    ProductResponse product = productService.getById(id, requesterId);
    // Owners can see their own drafts, so only anonymous responses are safe for shared caches.
    return requesterId == null ? publicCatalogCache.shared(product) : ResponseEntity.ok(product);
  }

  /**
   * Deliberately not {@code @AuthenticationPrincipal UUID requesterId}: on a permitAll endpoint, an
   * unauthenticated caller still has an Authentication in the context (Spring Security's
   * AnonymousAuthenticationFilter populates one), and its principal is the string "anonymousUser" —
   * not null. Resolving that directly into a UUID-typed argument would throw at request-handling
   * time for every anonymous product view. Taking Authentication and checking the principal's
   * actual type here sidesteps that entirely.
   */
  private UUID extractUserId(Authentication authentication) {
    if (authentication == null) {
      return null;
    }
    Object principal = authentication.getPrincipal();
    return principal instanceof UUID userId ? userId : null;
  }

  @PostMapping
  public ResponseEntity<ProductResponse> create(
      @AuthenticationPrincipal UUID userId, @Valid @RequestBody ProductRequest request) {
    return ResponseEntity.ok(productService.create(userId, request));
  }

  @PatchMapping("/{id}")
  public ProductResponse update(
      @PathVariable UUID id,
      @AuthenticationPrincipal UUID userId,
      @Valid @RequestBody ProductUpdateRequest request) {
    return productService.update(id, userId, request);
  }

  @PostMapping("/{id}/publish")
  public ResponseEntity<Void> publish(@PathVariable UUID id, @AuthenticationPrincipal UUID userId) {
    productService.publish(id, userId);
    return ResponseEntity.noContent().build();
  }

  @DeleteMapping("/{id}")
  public ResponseEntity<Void> archive(@PathVariable UUID id, @AuthenticationPrincipal UUID userId) {
    productService.archive(id, userId);
    return ResponseEntity.noContent().build();
  }
}
