package com.marketplace.catalog.event;

import java.time.Instant;
import java.util.UUID;

/** Single event shape for all catalog lifecycle events, so one queue and one listener can handle created/updated/deleted without a type-per-payload mismatch. */
public record ProductCatalogEvent(UUID productId, EventType eventType, Instant occurredAt) {

    public enum EventType {
        CREATED,
        UPDATED,
        DELETED
    }

    public static ProductCatalogEvent created(UUID productId) {
        return new ProductCatalogEvent(productId, EventType.CREATED, Instant.now());
    }

    public static ProductCatalogEvent updated(UUID productId) {
        return new ProductCatalogEvent(productId, EventType.UPDATED, Instant.now());
    }

    public static ProductCatalogEvent deleted(UUID productId) {
        return new ProductCatalogEvent(productId, EventType.DELETED, Instant.now());
    }
}
