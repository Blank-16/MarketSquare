package com.marketplace.auth.dto;

import java.util.List;
import java.util.UUID;

public record AuthResponse(
    UUID userId,
    String email,
    String role,
    List<String> permissions,
    String accessToken,
    boolean mfaEnabled,
    boolean mfaVerified) {}
