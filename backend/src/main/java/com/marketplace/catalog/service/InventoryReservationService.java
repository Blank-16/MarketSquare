package com.marketplace.catalog.service;

import java.util.UUID;

/** Provides an atomic admission counter while Postgres remains the inventory system of record. */
public interface InventoryReservationService {

  /** Initializes the counter for a new inventory item. */
  void seed(UUID productId, int quantity);

  /** Initializes a missing counter without overwriting concurrent reservations. */
  void seedIfAbsent(UUID productId, int quantity);

  /** Applies an atomic relative inventory change. */
  void adjust(UUID productId, int delta);

  /** Atomically checks and decrements. Returns true if the full quantity was reserved. */
  boolean reserve(UUID productId, int quantity);

  /**
   * Compensating action for a reservation that must be undone (checkout failed after reserving, or
   * payment failed).
   */
  void release(UUID productId, int quantity);

  /** Applies a compensation at most once for a persisted reservation. */
  void releaseOnce(UUID productId, int quantity, UUID reservationId);
}
