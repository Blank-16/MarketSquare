package com.marketplace.catalog.service;

import java.util.UUID;

/**
 * The high-contention hot path for stock changes at checkout — see DESIGN.md's "Handling
 * concurrent sales at scale" section for why this exists instead of relying on the Postgres row
 * lock alone. Postgres remains the system of record; this is the fast, high-throughput gate in
 * front of it during a spike, kept in sync with Postgres rather than replacing it.
 */
public interface InventoryReservationService {

    /** Initializes the counter for a brand-new product. Never call this for an existing product — see adjust(). */
    void seed(UUID productId, int quantity);

    /**
     * Same intent as seed(), but a no-op if the key already exists. Used by startup warmup,
     * which runs concurrently with live traffic that may have already lazily seeded (and
     * decremented) a given key via the cold-start fallback in {@link RedisInventoryReservationService} —
     * an unconditional seed() there would silently erase a legitimate sale that happened in the
     * narrow window between the server accepting connections and warmup reaching that product.
     */
    void seedIfAbsent(UUID productId, int quantity);

    /** Applies a relative change (positive or negative) rather than overwriting — safe to call while concurrent reservations are in flight, unlike a blind SET. */
    void adjust(UUID productId, int delta);

    /** Atomically checks and decrements. Returns true if the full quantity was reserved. */
    boolean reserve(UUID productId, int quantity);

    /** Compensating action for a reservation that must be undone (checkout failed after reserving, or payment failed). */
    void release(UUID productId, int quantity);
}
