package com.marketplace.auth.mfa;

import java.util.UUID;

public interface MfaEnrollmentStatusReader {

  boolean isEnabled(UUID userId);
}
