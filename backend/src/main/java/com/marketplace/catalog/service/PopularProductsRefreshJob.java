package com.marketplace.catalog.service;

import jakarta.persistence.EntityManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Keeps {@code popular_products} current for the "most popular in category" feature. A materialized
 * view rather than a live GROUP BY because this backs a homepage query path — recomputing "most
 * ordered products" across the whole order_items table on every page view would not scale, and a
 * few minutes of staleness on a "trending" list is an acceptable, explicit trade-off (see DESIGN.md).
 */
@Component
public class PopularProductsRefreshJob {

    private static final Logger log = LoggerFactory.getLogger(PopularProductsRefreshJob.class);
    private static final long REFRESH_INTERVAL_MILLIS = 15 * 60 * 1000;

    private final EntityManager entityManager;

    public PopularProductsRefreshJob(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    @Scheduled(fixedRate = REFRESH_INTERVAL_MILLIS)
    @Transactional
    public void refresh() {
        entityManager.createNativeQuery("refresh materialized view concurrently popular_products").executeUpdate();
        log.info("refreshed popular_products materialized view");
    }
}
