package com.marketplace.catalog.service;

import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.entity.ProductStatus;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.repository.ProductVariantRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Component;

/** Warms published SKU counters in bounded pages to avoid cache-cold database fan-out. */
@Component
@ConditionalOnProperty(name = "marketplace.inventory.warmup-enabled", havingValue = "true")
public class InventoryCacheWarmupRunner implements ApplicationRunner {

  private static final Logger log = LoggerFactory.getLogger(InventoryCacheWarmupRunner.class);
  private static final int PAGE_SIZE = 500;

  private final ProductRepository productRepository;
  private final ProductVariantRepository productVariantRepository;
  private final InventoryReservationService inventoryReservationService;

  public InventoryCacheWarmupRunner(
      ProductRepository productRepository,
      ProductVariantRepository productVariantRepository,
      InventoryReservationService inventoryReservationService) {
    this.productRepository = productRepository;
    this.productVariantRepository = productVariantRepository;
    this.inventoryReservationService = inventoryReservationService;
  }

  @Override
  public void run(ApplicationArguments args) {
    int seeded = 0;
    Pageable page = PageRequest.of(0, PAGE_SIZE);
    var results = productRepository.findByStatus(ProductStatus.PUBLISHED, page);

    while (!results.isEmpty()) {
      for (Product product : results) {
        inventoryReservationService.seedIfAbsent(product.getId(), product.getStockQuantity());
        for (var variant : productVariantRepository.findByProductId(product.getId())) {
          inventoryReservationService.seedIfAbsent(variant.getId(), variant.getStockQuantity());
          seeded++;
        }
      }
      if (!results.hasNext()) {
        break;
      }
      page = results.nextPageable();
      results = productRepository.findByStatus(ProductStatus.PUBLISHED, page);
    }

    log.info("warmed Redis stock counters for {} published SKUs", seeded);
  }
}
