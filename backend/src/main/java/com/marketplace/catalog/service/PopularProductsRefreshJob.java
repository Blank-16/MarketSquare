package com.marketplace.catalog.service;

import jakarta.persistence.EntityManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Refreshes the read-optimized popular-products projection on one application replica. */
@Component
@ConditionalOnProperty(
    name = "marketplace.jobs.popular-products.enabled",
    havingValue = "true",
    matchIfMissing = true)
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
    boolean lockAcquired =
        Boolean.TRUE.equals(
            entityManager
                .createNativeQuery("select pg_try_advisory_xact_lock(684293672911)", Boolean.class)
                .getSingleResult());
    if (!lockAcquired) {
      log.debug("popular_products refresh is already running on another replica");
      return;
    }
    entityManager
        .createNativeQuery("refresh materialized view concurrently popular_products")
        .executeUpdate();
    log.info("refreshed popular_products materialized view");
  }
}
