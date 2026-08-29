package com.marketplace.common.filter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.marketplace.auth.mfa.MfaAuthorities;
import com.marketplace.common.security.AccessPrincipalVerifier;
import com.marketplace.common.security.JwtService;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

class JwtAuthFilterTest {

  @AfterEach
  void clearSecurityContext() {
    SecurityContextHolder.clearContext();
  }

  @Test
  void grantsStepUpAuthorityOnlyFromARecentSignedClaim() throws Exception {
    JwtService jwtService = mock(JwtService.class);
    AccessPrincipalVerifier principalVerifier = mock(AccessPrincipalVerifier.class);
    JwtService.AccessPrincipal principal =
        new JwtService.AccessPrincipal(
            UUID.randomUUID(), "SUPER_ADMIN", Set.of("administrators:manage"), 0, true);
    when(jwtService.parseAccessToken("signed-token")).thenReturn(principal);
    when(principalVerifier.isCurrent(principal)).thenReturn(true);
    MockHttpServletRequest request = new MockHttpServletRequest();
    request.addHeader("Authorization", "Bearer signed-token");

    new JwtAuthFilter(jwtService, principalVerifier)
        .doFilter(request, new MockHttpServletResponse(), new MockFilterChain());

    assertThat(SecurityContextHolder.getContext().getAuthentication().getAuthorities())
        .extracting(Object::toString)
        .contains("ROLE_SUPER_ADMIN", "administrators:manage", MfaAuthorities.STEP_UP_VERIFIED);
  }

  @Test
  void omitsStepUpAuthorityWhenTheClaimIsAbsentOrStale() throws Exception {
    JwtService jwtService = mock(JwtService.class);
    AccessPrincipalVerifier principalVerifier = mock(AccessPrincipalVerifier.class);
    JwtService.AccessPrincipal principal =
        new JwtService.AccessPrincipal(
            UUID.randomUUID(), "ADMIN", Set.of("admin:access"), 0, false);
    when(jwtService.parseAccessToken("signed-token")).thenReturn(principal);
    when(principalVerifier.isCurrent(principal)).thenReturn(true);
    MockHttpServletRequest request = new MockHttpServletRequest();
    request.addHeader("Authorization", "Bearer signed-token");

    new JwtAuthFilter(jwtService, principalVerifier)
        .doFilter(request, new MockHttpServletResponse(), new MockFilterChain());

    assertThat(SecurityContextHolder.getContext().getAuthentication().getAuthorities())
        .extracting(Object::toString)
        .doesNotContain(MfaAuthorities.STEP_UP_VERIFIED);
  }
}
