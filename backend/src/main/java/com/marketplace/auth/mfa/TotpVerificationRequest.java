package com.marketplace.auth.mfa;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record TotpVerificationRequest(
    @NotBlank(message = "Code is required")
        @Pattern(regexp = "\\d{6}", message = "Code must contain exactly six digits")
        String code) {}
