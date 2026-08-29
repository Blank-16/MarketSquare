package com.marketplace.auth.mfa;

public record MfaStatusResponse(boolean enabled, boolean enrollmentPending) {}
