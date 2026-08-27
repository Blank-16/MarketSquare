package com.marketplace.common.security;

public interface AccessPrincipalVerifier {

  boolean isCurrent(JwtService.AccessPrincipal principal);
}
