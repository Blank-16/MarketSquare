package com.marketplace.fraud.policy;

import com.marketplace.order.entity.ShippingMethod;
import java.math.BigDecimal;
import java.time.Duration;

public record FraudRiskContext(
    BigDecimal orderTotal,
    ShippingMethod shippingMethod,
    Duration accountAge,
    long previousCompletedOrders,
    int itemQuantity) {}
