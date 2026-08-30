package com.marketplace.order.service;

import java.util.UUID;

public record OrderInventoryRelease(UUID inventoryItemId, int quantity) {}
