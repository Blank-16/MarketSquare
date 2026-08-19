package com.marketplace.common.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Rejects cross-origin refresh and logout requests that rely on the authentication cookie. */
@Component
public class CookieOriginFilter extends OncePerRequestFilter {

  private final String allowedOrigin;

  public CookieOriginFilter(@Value("${marketplace.cors.allowed-origin}") String allowedOrigin) {
    this.allowedOrigin = normalize(allowedOrigin);
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (isCookieMutation(request)) {
      String origin = request.getHeader("Origin");
      if (origin != null && !isAllowed(origin)) {
        response.setStatus(HttpStatus.FORBIDDEN.value());
        response.setContentType("application/problem+json");
        response
            .getWriter()
            .write(
                "{\"title\":\"Forbidden\",\"status\":403,\"detail\":\"Cross-origin cookie mutation rejected\"}");
        return;
      }
    }
    chain.doFilter(request, response);
  }

  private boolean isCookieMutation(HttpServletRequest request) {
    if (!"POST".equalsIgnoreCase(request.getMethod())) {
      return false;
    }
    String uri = request.getRequestURI();
    return uri.equals("/api/v1/auth/refresh") || uri.equals("/api/v1/auth/logout");
  }

  private boolean isAllowed(String origin) {
    try {
      return normalize(origin).equals(allowedOrigin);
    } catch (IllegalArgumentException ex) {
      return false;
    }
  }

  private String normalize(String origin) {
    URI uri = URI.create(origin);
    String scheme = uri.getScheme();
    String host = uri.getHost();
    if (scheme == null || host == null || !(scheme.equals("http") || scheme.equals("https"))) {
      throw new IllegalArgumentException("Origin must be an HTTP(S) origin");
    }
    int port = uri.getPort();
    boolean defaultPort =
        (scheme.equals("http") && port == 80) || (scheme.equals("https") && port == 443);
    return scheme + "://" + host + (port < 0 || defaultPort ? "" : ":" + port);
  }
}
