package com.marketplace.common.filter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketplace.common.dto.ErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Enforces fixed-window limits in Redis so every API instance shares the same counters. */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

  private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);
  private static final Duration WINDOW = Duration.ofMinutes(1);
  private static final DefaultRedisScript<Long> INCREMENT_WITH_EXPIRY =
      new DefaultRedisScript<>(
          "local count = redis.call('INCR', KEYS[1]); "
              + "if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; "
              + "return count;",
          Long.class);

  private static final String VIEWER_ADDRESS_HEADER = "CloudFront-Viewer-Address";

  private final StringRedisTemplate redisTemplate;
  private final ObjectMapper objectMapper;

  /**
   * Only enable behind CloudFront with an origin that rejects direct traffic. The header is set by
   * CloudFront and overwrites any client-supplied value; elsewhere it is attacker-controlled.
   */
  @Value("${marketplace.rate-limit.trust-cloudfront-viewer-address:false}")
  private boolean trustViewerAddress;

  public RateLimitFilter(StringRedisTemplate redisTemplate, ObjectMapper objectMapper) {
    this.redisTemplate = redisTemplate;
    this.objectMapper = objectMapper;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    RateLimitTier tier = classify(request);
    if (tier == null) {
      chain.doFilter(request, response);
      return;
    }

    String key = "rate-limit:" + tier.name().toLowerCase() + ":" + clientAddress(request);
    try {
      Long count =
          redisTemplate.execute(
              INCREMENT_WITH_EXPIRY, List.of(key), String.valueOf(WINDOW.toMillis()));
      if (count != null && count > tier.limit) {
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader("Retry-After", String.valueOf(WINDOW.toSeconds()));
        writeError(
            response,
            "RATE_LIMIT_EXCEEDED",
            "Request limit exceeded. Please wait before trying again.");
        return;
      }
    } catch (RuntimeException ex) {
      if (tier == RateLimitTier.BROWSE) {
        log.warn("distributed browse rate limiter unavailable; allowing request through", ex);
      } else {
        log.error("distributed rate limiter unavailable for critical endpoint", ex);
        response.setStatus(HttpStatus.SERVICE_UNAVAILABLE.value());
        response.setHeader("Retry-After", "30");
        writeError(
            response,
            "REQUEST_PROTECTION_UNAVAILABLE",
            "Request protection is temporarily unavailable. Please try again shortly.");
        return;
      }
    }
    chain.doFilter(request, response);
  }

  private String clientAddress(HttpServletRequest request) {
    if (trustViewerAddress) {
      String viewerAddress = request.getHeader(VIEWER_ADDRESS_HEADER);
      if (viewerAddress != null && !viewerAddress.isBlank()) {
        int portSeparator = viewerAddress.lastIndexOf(':');
        String host = portSeparator > 0 ? viewerAddress.substring(0, portSeparator) : viewerAddress;
        return host.strip();
      }
    }
    return request.getRemoteAddr();
  }

  private RateLimitTier classify(HttpServletRequest request) {
    String method = request.getMethod();
    String uri = request.getRequestURI();
    if ("POST".equalsIgnoreCase(method)) {
      if (uri.equals("/api/v1/auth/login")) {
        return RateLimitTier.AUTH_LOGIN;
      }
      if (uri.equals("/api/v1/auth/register")) {
        return RateLimitTier.AUTH_REGISTRATION;
      }
      if (uri.equals("/api/v1/auth/refresh") || uri.equals("/api/v1/auth/logout")) {
        return RateLimitTier.AUTH_SESSION;
      }
      if (uri.equals("/api/v1/auth/admin-invitations/accept")) {
        return RateLimitTier.AUTH_INVITATION;
      }
      if (uri.startsWith("/api/v1/auth/")) {
        return RateLimitTier.AUTH_SENSITIVE;
      }
    }
    if ("POST".equalsIgnoreCase(method) && uri.equals("/api/v1/orders")) {
      return RateLimitTier.CHECKOUT;
    }
    if ("GET".equalsIgnoreCase(method)
        && (uri.startsWith("/api/v1/products") || uri.startsWith("/api/v1/categories"))) {
      return RateLimitTier.BROWSE;
    }
    return null;
  }

  private void writeError(HttpServletResponse response, String code, String message)
      throws IOException {
    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
    objectMapper.writeValue(response.getWriter(), ErrorResponse.of(code, message, List.of()));
  }

  private enum RateLimitTier {
    AUTH_LOGIN(10),
    AUTH_REGISTRATION(10),
    AUTH_SESSION(60),
    AUTH_INVITATION(10),
    AUTH_SENSITIVE(10),
    CHECKOUT(5),
    BROWSE(300);

    private final int limit;

    RateLimitTier(int limit) {
      this.limit = limit;
    }
  }
}
