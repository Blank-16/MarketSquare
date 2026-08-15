package com.marketplace.auth.dto;

import com.marketplace.auth.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @Email @NotNull String email,
        @NotNull @Size(min = 8, max = 100, message = "Password must be at least 8 characters") String password,
        @NotNull Role role) {}
