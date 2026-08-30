package com.marketplace.fraud.service;

import java.util.UUID;

public interface FraudReviewLifecycle {

  void closeForOrderCancellation(UUID orderId);
}
