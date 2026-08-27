package com.marketplace.administration.dto;

import com.marketplace.auth.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AdminInvitationRequest(
    @NotBlank @Email @Size(max = 254) String email,
    @NotNull Role role,
    @NotBlank @Size(max = 500) String reason) {}
