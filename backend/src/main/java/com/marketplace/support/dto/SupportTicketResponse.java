package com.marketplace.support.dto;

import java.time.Instant;
import java.util.UUID;

public record SupportTicketResponse(
    UUID id,
    UUID orderId,
    String category,
    String status,
    String subject,
    String message,
    String adminResponse,
    Instant createdAt,
    Instant updatedAt) {}
