package com.marketplace.payment.dto;

import java.util.List;
import java.util.Map;

/** Totals cover every mismatch; {@code items} holds the oldest ones, capped for the screen. */
public record PaymentDriftReport(
    long total, Map<String, Long> countsByType, List<PaymentDriftItem> items) {}
