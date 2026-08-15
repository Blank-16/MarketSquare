package com.marketplace.catalog.service;

import com.marketplace.catalog.repository.ProductRepository;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Service;

@Service
public class RedisInventoryReservationService implements InventoryReservationService {

    private static final Logger log = LoggerFactory.getLogger(RedisInventoryReservationService.class);

    private static final String KEY_PREFIX = "stock:";
    private static final long KEY_MISSING_SENTINEL = -2L;
    private static final long INSUFFICIENT_STOCK_SENTINEL = -1L;

    private final StringRedisTemplate redisTemplate;
    private final RedisScript<Long> reserveStockScript;
    private final ProductRepository productRepository;

    public RedisInventoryReservationService(
            StringRedisTemplate redisTemplate, RedisScript<Long> reserveStockScript, ProductRepository productRepository) {
        this.redisTemplate = redisTemplate;
        this.reserveStockScript = reserveStockScript;
        this.productRepository = productRepository;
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
        // INCRBY with a negative delta is DECRBY; either way this is a single atomic command,
        // so it composes safely with concurrent reserve()/release() calls on the same key
        // regardless of ordering — unlike a read-modify-write, there's no window to race into.
        redisTemplate.opsForValue().increment(key(productId), delta);
    }

    @Override
    public boolean reserve(UUID productId, int quantity) {
        Long result = evaluateReserveScript(productId, quantity);

        if (result != null && result == KEY_MISSING_SENTINEL) {
            // Cold-start path: a product created before this cache existed, or a key evicted by
            // a Redis restart with no persistence configured. Deliberately a lazy, one-time
            // fallback to Postgres rather than a startup job that seeds every product — at
            // catalog scale that job would itself be a slow migration step, and most products
            // are never the target of a contended flash sale in the first place, so paying the
            // fallback cost once, only for the products that actually get bought, is cheaper.
            log.warn("no Redis stock counter for product {}, seeding from Postgres on demand", productId);
            seedFromPostgres(productId);
            result = evaluateReserveScript(productId, quantity);
        }

        return result != null && result != KEY_MISSING_SENTINEL && result != INSUFFICIENT_STOCK_SENTINEL;
    }

    @Override
    public void release(UUID productId, int quantity) {
        adjust(productId, quantity);
    }

    private Long evaluateReserveScript(UUID productId, int quantity) {
        return redisTemplate.execute(reserveStockScript, List.of(key(productId)), String.valueOf(quantity));
    }

    private void seedFromPostgres(UUID productId) {
        productRepository.findById(productId).ifPresent(product -> {
            // seedIfAbsent, not seed(): if two requests race this fallback for the same
            // never-seeded key, or if the startup warmup reaches this same product at the same
            // moment, whichever writes first should win and the rest should be no-ops — a blind
            // SET here could otherwise overwrite a decrement that already happened via whichever
            // path got there first.
            seedIfAbsent(productId, product.getStockQuantity());
        });
    }

    private String key(UUID productId) {
        return KEY_PREFIX + productId;
    }
}
