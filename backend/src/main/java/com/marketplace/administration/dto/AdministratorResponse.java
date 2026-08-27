package com.marketplace.administration.dto;

import com.marketplace.auth.entity.AccountStatus;
import com.marketplace.auth.entity.Role;
import java.time.Instant;
import java.util.UUID;

public record AdministratorResponse(
    UUID id, String email, Role role, AccountStatus status, Instant createdAt, Instant updatedAt) {}
