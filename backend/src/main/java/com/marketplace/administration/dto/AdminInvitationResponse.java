package com.marketplace.administration.dto;

import com.marketplace.auth.entity.Role;
import java.time.Instant;
import java.util.UUID;

public record AdminInvitationResponse(
    UUID id,
    String email,
    Role role,
    AdminInvitationStatus status,
    UUID invitedBy,
    Instant expiresAt,
    Instant createdAt) {}
