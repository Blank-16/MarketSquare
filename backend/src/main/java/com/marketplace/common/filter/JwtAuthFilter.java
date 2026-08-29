package com.marketplace.common.filter;

import com.marketplace.auth.mfa.MfaAuthorities;
import com.marketplace.common.exception.InvalidTokenException;
import com.marketplace.common.security.AccessPrincipalVerifier;
import com.marketplace.common.security.JwtService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.stream.Stream;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Authenticates bearer access tokens and delegates account-state verification for principals that
 * require immediate server-side invalidation.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

  private static final String BEARER_PREFIX = "Bearer ";

  private final JwtService jwtService;
  private final AccessPrincipalVerifier accessPrincipalVerifier;

  public JwtAuthFilter(JwtService jwtService, AccessPrincipalVerifier accessPrincipalVerifier) {
    this.jwtService = jwtService;
    this.accessPrincipalVerifier = accessPrincipalVerifier;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    String header = request.getHeader("Authorization");
    if (header != null
        && header.startsWith(BEARER_PREFIX)
        && SecurityContextHolder.getContext().getAuthentication() == null) {
      String token = header.substring(BEARER_PREFIX.length());
      try {
        JwtService.AccessPrincipal principal = jwtService.parseAccessToken(token);
        if (!accessPrincipalVerifier.isCurrent(principal)) {
          throw new InvalidTokenException("Access token permissions are no longer current");
        }
        Stream<String> grantedAuthorities =
            Stream.concat(Stream.of("ROLE_" + principal.role()), principal.permissions().stream());
        if (principal.mfaVerified()) {
          grantedAuthorities =
              Stream.concat(grantedAuthorities, Stream.of(MfaAuthorities.STEP_UP_VERIFIED));
        }
        var authorities = grantedAuthorities.map(SimpleGrantedAuthority::new).toList();
        var authentication =
            new UsernamePasswordAuthenticationToken(principal.userId(), null, authorities);
        SecurityContextHolder.getContext().setAuthentication(authentication);
      } catch (InvalidTokenException ignored) {
        SecurityContextHolder.clearContext();
      }
    }
    chain.doFilter(request, response);
  }
}
