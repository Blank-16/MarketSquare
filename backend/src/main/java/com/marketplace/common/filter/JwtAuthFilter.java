package com.marketplace.common.filter;

import com.marketplace.common.exception.InvalidTokenException;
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
 * Authenticates requests from the Authorization header; the JWT itself is the source of truth, no
 * DB lookup per request.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

  private static final String BEARER_PREFIX = "Bearer ";

  private final JwtService jwtService;

  public JwtAuthFilter(JwtService jwtService) {
    this.jwtService = jwtService;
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
        var authorities =
            Stream.concat(Stream.of("ROLE_" + principal.role()), principal.permissions().stream())
                .map(SimpleGrantedAuthority::new)
                .toList();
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
