package com.marketplace.common.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.HttpStatus;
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

  private final StringRedisTemplate redisTemplate;

  public RateLimitFilter(StringRedisTemplate redisTemplate) {
    this.redisTemplate = redisTemplate;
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

    String key = "rate-limit:" + tier.name().toLowerCase() + ":" + request.getRemoteAddr();
    try {
      Long count =
          redisTemplate.execute(
              INCREMENT_WITH_EXPIRY, List.of(key), String.valueOf(WINDOW.toMillis()));
      if (count != null && count > tier.limit) {
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader("Retry-After", String.valueOf(WINDOW.toSeconds()));
        response.setContentType("application/problem+json");
        response
            .getWriter()
            .write(
                "{\"type\":\"about:blank\",\"title\":\"Too Many Requests\",\"status\":429,"
                    + "\"detail\":\"Request limit exceeded; retry shortly.\"}");
        return;
      }
    } catch (RuntimeException ex) {
      if (tier == RateLimitTier.BROWSE) {
        log.warn("distributed browse rate limiter unavailable; allowing request through", ex);
      } else {
        log.error("distributed rate limiter unavailable for critical endpoint", ex);
        response.setStatus(HttpStatus.SERVICE_UNAVAILABLE.value());
        response.setHeader("Retry-After", "30");
        response.setContentType("application/problem+json");
        response
            .getWriter()
            .write(
                "{\"type\":\"about:blank\",\"title\":\"Service Unavailable\",\"status\":503,"
                    + "\"detail\":\"Request protection is temporarily unavailable; retry shortly.\"}");
        return;
      }
    }
    chain.doFilter(request, response);
  }

  private RateLimitTier classify(HttpServletRequest request) {
    String method = request.getMethod();
    String uri = request.getRequestURI();
    if ("POST".equalsIgnoreCase(method) && uri.startsWith("/api/v1/auth/")) {
      return RateLimitTier.AUTH;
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

  private enum RateLimitTier {
    AUTH(10),
    CHECKOUT(5),
    BROWSE(300);

    private final int limit;

    RateLimitTier(int limit) {
      this.limit = limit;
    }
  }
}
