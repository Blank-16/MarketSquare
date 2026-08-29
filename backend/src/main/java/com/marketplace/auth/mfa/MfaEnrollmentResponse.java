package com.marketplace.auth.mfa;

public record MfaEnrollmentResponse(String secret, String otpAuthUri) {}
