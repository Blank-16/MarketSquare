package com.marketplace.administration.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AdminInvitationAcceptRequest(
    @NotBlank @Size(min = 40, max = 128) String token,
    @NotBlank @Size(min = 12, max = 128, message = "Password must be between 12 and 128 characters")
        String password) {}
