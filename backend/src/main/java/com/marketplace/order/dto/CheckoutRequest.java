package com.marketplace.order.dto;

import com.marketplace.order.entity.ShippingMethod;
import java.util.UUID;

public record CheckoutRequest(UUID addressId, ShippingMethod shippingMethod) {}
