package com.marketplace.common.filter;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.Refill;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Per-IP, per-route-tier token buckets.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final int BROWSE_CAPACITY = 100;
    private static final Duration BROWSE_REFILL_PERIOD = Duration.ofMinutes(1);

    private static final int CHECKOUT_CAPACITY = 5;
    private static final Duration CHECKOUT_REFILL_PERIOD = Duration.ofMinutes(1);

    private static final int MAX_TRACKED_CLIENTS = 50_000;
    private static final Duration STALE_ENTRY_THRESHOLD = Duration.ofMinutes(10);

    private final Map<String, BucketEntry> bucketsByKey = new ConcurrentHashMap<>();

    public RateLimitFilter() {
        java.util.concurrent.Executors.newSingleThreadScheduledExecutor()
            .scheduleAtFixedRate(this::sweepStaleEntries, 5, 5, java.util.concurrent.TimeUnit.MINUTES);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        RateLimitTier tier = classify(request);
        if (tier == null) {
            chain.doFilter(request, response);
            return;
        }

        if (bucketsByKey.size() >= MAX_TRACKED_CLIENTS) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            return;
        }

        String bucketKey = tier.name() + ":" + request.getRemoteAddr();
        BucketEntry entry = bucketsByKey.computeIfAbsent(bucketKey, key -> new BucketEntry(tier.newBucket()));
        entry.touch();

        if (entry.bucket().tryConsume(1)) {
            chain.doFilter(request, response);
        } else {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        }
    }

    private RateLimitTier classify(HttpServletRequest request) {
        String method = request.getMethod();
        String uri = request.getRequestURI();
        if ("GET".equalsIgnoreCase(method) && uri.startsWith("/api/v1/products")) {
            return RateLimitTier.BROWSE;
        }
        if ("POST".equalsIgnoreCase(method) && uri.equals("/api/v1/orders")) {
            return RateLimitTier.CHECKOUT;
        }
        return null;
    }

    private void sweepStaleEntries() {
        Instant cutoff = Instant.now().minus(STALE_ENTRY_THRESHOLD);
        bucketsByKey.values().removeIf(entry -> entry.lastAccess().isBefore(cutoff));
    }

    private enum RateLimitTier {
        BROWSE {
            @Override
            Bucket newBucket() {
                return buildBucket(BROWSE_CAPACITY, BROWSE_REFILL_PERIOD);
            }
        },
        CHECKOUT {
            @Override
            Bucket newBucket() {
                return buildBucket(CHECKOUT_CAPACITY, CHECKOUT_REFILL_PERIOD);
            }
        };

        abstract Bucket newBucket();

        static Bucket buildBucket(int capacity, Duration refillPeriod) {
            Bandwidth limit = Bandwidth.classic(capacity, Refill.greedy(capacity, refillPeriod));
            return Bucket.builder().addLimit(limit).build();
        }
    }

    private static final class BucketEntry {
        private final Bucket bucket;
        private volatile Instant lastAccess;

        private BucketEntry(Bucket bucket) {
            this.bucket = bucket;
            this.lastAccess = Instant.now();
        }

        private void touch() {
            lastAccess = Instant.now();
        }

        private Bucket bucket() {
            return bucket;
        }

        private Instant lastAccess() {
            return lastAccess;
        }
    }
}
