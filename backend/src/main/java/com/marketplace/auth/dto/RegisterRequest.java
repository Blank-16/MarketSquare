package com.marketplace.auth.dto;

import com.marketplace.auth.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
    @NotBlank @Email @Size(max = 254) String email,
    @NotBlank
    @Size(min = 6, max = 16, message = "Password must be between 6 and 16 characters")
    @Pattern(regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^a-zA-Z0-9]).{6,16}$", 
             message = "Password must contain at least one lowercase, one uppercase, one number, and one symbol")
    String password,
    @NotNull Role role) {}
