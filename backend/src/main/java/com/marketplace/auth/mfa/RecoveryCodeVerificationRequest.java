package com.marketplace.auth.mfa;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record RecoveryCodeVerificationRequest(
    @NotBlank(message = "Recovery code is required")
        @Pattern(
            regexp = "(?i)[A-Z2-7]{4}(?:-?[A-Z2-7]{4}){3}",
            message = "Recovery code has an invalid format")
        String recoveryCode) {}
