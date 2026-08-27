package com.marketplace.administration.dto;

import com.marketplace.administration.audit.AdminAuditAction;
import java.time.Instant;
import java.util.UUID;

public record AdminAuditResponse(
    UUID id,
    UUID actorUserId,
    AdminAuditAction action,
    String targetType,
    String targetId,
    String reason,
    String previousState,
    String newState,
    String correlationId,
    String sourceIp,
    String userAgent,
    Instant occurredAt) {}
