package com.marketplace.common.filter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketplace.common.dto.ErrorResponse;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.concurrent.Semaphore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Caps concurrent requests per instance. With virtual threads nothing else bounds concurrency, so
 * an overload would queue every request behind the database pool until timeouts cascade. Rejecting
 * the excess immediately with a retryable 503 keeps the requests that were admitted fast. Health
 * probes and payment webhooks are exempt so the platform can still observe the instance and
 * Stripe's deliveries are not turned into retries.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LoadSheddingFilter extends OncePerRequestFilter {

  private final ObjectMapper objectMapper;
  private final Semaphore permits;
  private final boolean enabled;
  private final Counter shed;

  public LoadSheddingFilter(
      ObjectMapper objectMapper,
      MeterRegistry meterRegistry,
      @Value("${marketplace.load-shedding.max-in-flight:1000}") int maxInFlight,
      @Value("${marketplace.load-shedding.enabled:true}") boolean enabled) {
    this.objectMapper = objectMapper;
    this.enabled = enabled && maxInFlight > 0;
    this.permits = new Semaphore(this.enabled ? maxInFlight : 1);
    this.shed = Counter.builder("marketplace.http.shed").register(meterRegistry);
    if (this.enabled) {
      Gauge.builder("marketplace.http.in_flight", permits, p -> maxInFlight - p.availablePermits())
          .register(meterRegistry);
    }
  }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    String uri = request.getRequestURI();
    return !enabled
        || uri.startsWith("/actuator")
        || uri.startsWith("/api/v1/payments/")
        || uri.startsWith("/ws");
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (!permits.tryAcquire()) {
      shed.increment();
      response.setStatus(HttpStatus.SERVICE_UNAVAILABLE.value());
      response.setHeader("Retry-After", "1");
      response.setContentType(MediaType.APPLICATION_JSON_VALUE);
      objectMapper.writeValue(
          response.getWriter(),
          ErrorResponse.of(
              "SERVER_BUSY",
              "The service is handling heavy traffic. Please retry shortly.",
              List.of()));
      return;
    }
    try {
      chain.doFilter(request, response);
    } finally {
      permits.release();
    }
  }
}
