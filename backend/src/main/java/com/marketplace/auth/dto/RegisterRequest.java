package com.marketplace.auth.dto;

import com.marketplace.auth.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
    @NotBlank @Email @Size(max = 254) String email,
    @NotBlank @Size(min = 12, max = 128, message = "Password must be between 12 and 128 characters")
        String password,
    @NotNull Role role) {}
