package com.marketplace.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.catalog.dto.CategoryResponse;
import com.marketplace.catalog.dto.ProductResponse;
import com.marketplace.catalog.service.CatalogQueryService;
import com.marketplace.catalog.service.CatalogReadCache;
import com.marketplace.catalog.service.CategoryService;
import com.marketplace.catalog.service.ProductService;
import com.marketplace.common.exception.ResourceNotFoundException;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

class CatalogQueryServiceTest {

  private ProductService productService;
  private CategoryService categoryService;
  private CatalogQueryService service;

  @BeforeEach
  void setUp() {
    productService = mock(ProductService.class);
    categoryService = mock(CategoryService.class);
    CatalogReadCache cache =
        new CatalogReadCache(new SimpleMeterRegistry(), 60, 60, 60, 60, 100, 100);
    service = new CatalogQueryService(productService, categoryService, cache);
  }

  @Test
  void repeatedSearchesAreServedFromMemory() {
    Pageable pageable = PageRequest.of(0, 20, Sort.by("price"));
    Page<ProductResponse> page = new PageImpl<>(List.of());
    when(productService.search(any(), any(), any(), any(), any(), any())).thenReturn(page);

    Page<ProductResponse> first =
        service.search(null, null, new BigDecimal("10"), null, "Mug", pageable);
    Page<ProductResponse> second =
        service.search(null, null, new BigDecimal("10.00"), null, " mug ", pageable);

    assertThat(second).isSameAs(first);
    verify(productService, times(1)).search(any(), any(), any(), any(), any(), any());
  }

  @Test
  void differentSortOrdersAreCachedSeparately() {
    when(productService.search(any(), any(), any(), any(), any(), any()))
        .thenReturn(new PageImpl<>(List.of()));

    service.search(null, null, null, null, null, PageRequest.of(0, 20, Sort.by("price")));
    service.search(null, null, null, null, null, PageRequest.of(0, 20, Sort.by("title")));

    verify(productService, times(2)).search(any(), any(), any(), any(), any(), any());
  }

  @Test
  void deepPagesBypassTheCache() {
    when(productService.search(any(), any(), any(), any(), any(), any()))
        .thenReturn(new PageImpl<>(List.of()));
    Pageable deep = PageRequest.of(500, 20);

    service.search(null, null, null, null, null, deep);
    service.search(null, null, null, null, null, deep);

    verify(productService, times(2)).search(any(), any(), any(), any(), any(), eq(deep));
  }

  @Test
  void productWritesEvictTheCachedProductAndLists() {
    UUID productId = UUID.randomUUID();
    ProductResponse product = mock(ProductResponse.class);
    when(productService.getById(productId, null)).thenReturn(product);

    service.publicProduct(productId);
    service.publicProduct(productId);
    verify(productService, times(1)).getById(productId, null);

    service.productChanged(productId);
    service.publicProduct(productId);

    verify(productService, times(2)).getById(productId, null);
  }

  @Test
  void failedLoadsAreNotCached() {
    UUID productId = UUID.randomUUID();
    when(productService.getById(productId, null))
        .thenThrow(new ResourceNotFoundException("PRODUCT_NOT_FOUND", "missing"));

    assertThatThrownBy(() -> service.publicProduct(productId))
        .isInstanceOf(ResourceNotFoundException.class);
    assertThatThrownBy(() -> service.publicProduct(productId))
        .isInstanceOf(ResourceNotFoundException.class);

    verify(productService, times(2)).getById(productId, null);
  }

  @Test
  void categoriesAreLoadedOnce() {
    List<CategoryResponse> categories = List.of();
    when(categoryService.listAll()).thenReturn(categories);

    service.categories();
    service.categories();

    verify(categoryService, times(1)).listAll();
  }
}
