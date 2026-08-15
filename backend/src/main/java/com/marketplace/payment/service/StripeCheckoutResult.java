package com.marketplace.payment.service;

public record StripeCheckoutResult(String sessionId, String checkoutUrl) {}
