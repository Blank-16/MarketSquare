package com.marketplace.catalog.service;

import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.repository.ProductVariantRepository;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Service;

@Service
public class RedisInventoryReservationService implements InventoryReservationService {

  private static final Logger log = LoggerFactory.getLogger(RedisInventoryReservationService.class);

  private static final String KEY_PREFIX = "stock:";
  private static final long KEY_MISSING_SENTINEL = -2L;
  private static final long INSUFFICIENT_STOCK_SENTINEL = -1L;
  private static final long RELEASE_KEY_MISSING_SENTINEL = -1L;
  private static final Duration COMPENSATION_MARKER_TTL = Duration.ofDays(30);

  private final StringRedisTemplate redisTemplate;
  private final RedisScript<Long> reserveStockScript;
  private final RedisScript<Long> releaseStockOnceScript;
  private final ProductRepository productRepository;
  private final ProductVariantRepository productVariantRepository;

  public RedisInventoryReservationService(
      StringRedisTemplate redisTemplate,
      @Qualifier("reserveStockScript") RedisScript<Long> reserveStockScript,
      @Qualifier("releaseStockOnceScript") RedisScript<Long> releaseStockOnceScript,
      ProductRepository productRepository,
      ProductVariantRepository productVariantRepository) {
    this.redisTemplate = redisTemplate;
    this.reserveStockScript = reserveStockScript;
    this.releaseStockOnceScript = releaseStockOnceScript;
    this.productRepository = productRepository;
    this.productVariantRepository = productVariantRepository;
  }

  @Override
  public void seed(UUID productId, int quantity) {
    redisTemplate.opsForValue().set(key(productId), String.valueOf(quantity));
  }

  @Override
  public void seedIfAbsent(UUID productId, int quantity) {
    redisTemplate.opsForValue().setIfAbsent(key(productId), String.valueOf(quantity));
  }

  @Override
  public void adjust(UUID productId, int delta) {
    if (delta == 0) {
      return;
    }
    // A relative atomic update composes with concurrent reservations and releases.
    redisTemplate.opsForValue().increment(key(productId), delta);
  }

  @Override
  public boolean reserve(UUID productId, int quantity) {
    Long result = evaluateReserveScript(productId, quantity);

    if (result != null && result == KEY_MISSING_SENTINEL) {
      // Recover a missing cache entry from the authoritative inventory ledger.
      log.warn("no Redis stock counter for product {}, seeding from Postgres on demand", productId);
      seedFromPostgres(productId);
      result = evaluateReserveScript(productId, quantity);
    }

    return result != null
        && result != KEY_MISSING_SENTINEL
        && result != INSUFFICIENT_STOCK_SENTINEL;
  }

  @Override
  public void release(UUID productId, int quantity) {
    adjust(productId, quantity);
  }

  @Override
  public void releaseOnce(UUID productId, int quantity, UUID reservationId) {
    Long result = evaluateReleaseOnceScript(productId, quantity, reservationId);
    if (result != null && result == RELEASE_KEY_MISSING_SENTINEL) {
      if (!seedFromPostgres(productId)) {
        throw new IllegalStateException("Inventory ledger entry does not exist for " + productId);
      }
      redisTemplate
          .opsForValue()
          .setIfAbsent(compensationKey(reservationId, productId), "1", COMPENSATION_MARKER_TTL);
      return;
    }
    if (result == null || result == RELEASE_KEY_MISSING_SENTINEL) {
      throw new IllegalStateException("Inventory counter could not be restored for " + productId);
    }
  }

  private Long evaluateReserveScript(UUID productId, int quantity) {
    return redisTemplate.execute(
        reserveStockScript, List.of(key(productId)), String.valueOf(quantity));
  }

  private Long evaluateReleaseOnceScript(UUID productId, int quantity, UUID reservationId) {
    return redisTemplate.execute(
        releaseStockOnceScript,
        List.of(key(productId), compensationKey(reservationId, productId)),
        String.valueOf(quantity),
        String.valueOf(COMPENSATION_MARKER_TTL.toSeconds()));
  }

  private boolean seedFromPostgres(UUID productId) {
    Integer quantity =
        productRepository
            .findById(productId)
            .map(product -> product.getStockQuantity())
            .orElseGet(
                () ->
                    productVariantRepository
                        .findById(productId)
                        .map(variant -> variant.getStockQuantity())
                        .orElse(null));
    if (quantity != null) {
      // Preserve a counter created or decremented by a concurrent request.
      seedIfAbsent(productId, quantity);
      return true;
    }
    return false;
  }

  private String key(UUID productId) {
    return KEY_PREFIX + productId;
  }

  private String compensationKey(UUID reservationId, UUID productId) {
    return "stock-release:" + reservationId + ":" + productId;
  }
}
