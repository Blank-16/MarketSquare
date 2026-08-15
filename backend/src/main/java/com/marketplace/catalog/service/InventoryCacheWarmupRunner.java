package com.marketplace.catalog.service;

import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.entity.ProductStatus;
import com.marketplace.catalog.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Component;

/**
 * Seeds the Redis stock counter for every published product on application startup, so
 * {@link RedisInventoryReservationService}'s per-request cold-start fallback (see its own
 * javadoc) is a rare safety net rather than the normal path. Without this, every app restart or
 * Redis data-loss event would leave the very first requests against every published product
 * paying a Postgres read — fine for one request, a real thundering-herd-of-reads risk if it's
 * three hundred thousand requests hitting a newly-restarted instance for a live flash sale at
 * once. Running once at boot, over a bounded page size, avoids ever being on that path for
 * traffic that matters.
 */
@Component
public class InventoryCacheWarmupRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(InventoryCacheWarmupRunner.class);
    private static final int PAGE_SIZE = 500;

    private final ProductRepository productRepository;
    private final InventoryReservationService inventoryReservationService;

    public InventoryCacheWarmupRunner(
            ProductRepository productRepository, InventoryReservationService inventoryReservationService) {
        this.productRepository = productRepository;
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
                seeded++;
            }
            if (!results.hasNext()) {
                break;
            }
            page = results.nextPageable();
            results = productRepository.findByStatus(ProductStatus.PUBLISHED, page);
        }

        log.info("warmed Redis stock counters for {} published products", seeded);
    }
}
