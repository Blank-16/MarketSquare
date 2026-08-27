package com.marketplace.administration.audit;

public record AdminRequestMetadata(String correlationId, String sourceIp, String userAgent) {}
