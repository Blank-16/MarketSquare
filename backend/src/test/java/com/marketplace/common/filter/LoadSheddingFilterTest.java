package com.marketplace.common.filter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class LoadSheddingFilterTest {

  private final SimpleMeterRegistry registry = new SimpleMeterRegistry();

  private LoadSheddingFilter filter(int maxInFlight, boolean enabled) {
    return new LoadSheddingFilter(new ObjectMapper(), registry, maxInFlight, enabled);
  }

  @Test
  void rejectsRequestsBeyondTheLimitWithARetryableResponse() throws Exception {
    LoadSheddingFilter filter = filter(1, true);
    MockHttpServletResponse admitted = new MockHttpServletResponse();
    MockHttpServletResponse rejected = new MockHttpServletResponse();
    FilterChain whileBusy =
        (request, response) ->
            filter.doFilter(
                new MockHttpServletRequest("GET", "/api/v1/products"),
                rejected,
                new MockFilterChain());

    filter.doFilter(new MockHttpServletRequest("GET", "/api/v1/products"), admitted, whileBusy);

    assertThat(admitted.getStatus()).isEqualTo(200);
    assertThat(rejected.getStatus()).isEqualTo(503);
    assertThat(rejected.getHeader("Retry-After")).isEqualTo("1");
    assertThat(rejected.getContentAsString()).contains("SERVER_BUSY");
    assertThat(registry.get("marketplace.http.shed").counter().count()).isEqualTo(1.0);
  }

  @Test
  void releasesThePermitAfterTheRequestCompletes() throws Exception {
    LoadSheddingFilter filter = filter(1, true);

    filter.doFilter(
        new MockHttpServletRequest("GET", "/api/v1/products"),
        new MockHttpServletResponse(),
        new MockFilterChain());
    MockHttpServletResponse second = new MockHttpServletResponse();
    filter.doFilter(
        new MockHttpServletRequest("GET", "/api/v1/products"), second, new MockFilterChain());

    assertThat(second.getStatus()).isEqualTo(200);
  }

  @Test
  void releasesThePermitWhenTheRequestFails() throws Exception {
    LoadSheddingFilter filter = filter(1, true);
    FilterChain failing =
        (request, response) -> {
          throw new IllegalStateException("boom");
        };

    assertThatThrownBy(
            () ->
                filter.doFilter(
                    new MockHttpServletRequest("GET", "/api/v1/products"),
                    new MockHttpServletResponse(),
                    failing))
        .isInstanceOf(IllegalStateException.class);
    MockHttpServletResponse next = new MockHttpServletResponse();
    filter.doFilter(
        new MockHttpServletRequest("GET", "/api/v1/products"), next, new MockFilterChain());

    assertThat(next.getStatus()).isEqualTo(200);
  }

  @Test
  void healthProbesAndWebhooksAreNeverShed() throws Exception {
    LoadSheddingFilter filter = filter(1, true);
    MockHttpServletResponse health = new MockHttpServletResponse();
    MockHttpServletResponse webhook = new MockHttpServletResponse();
    FilterChain whileBusy =
        (request, response) -> {
          filter.doFilter(
              new MockHttpServletRequest("GET", "/actuator/health/readiness"),
              health,
              new MockFilterChain());
          filter.doFilter(
              new MockHttpServletRequest("POST", "/api/v1/payments/webhook"),
              webhook,
              new MockFilterChain());
        };

    filter.doFilter(
        new MockHttpServletRequest("GET", "/api/v1/products"),
        new MockHttpServletResponse(),
        whileBusy);

    assertThat(health.getStatus()).isEqualTo(200);
    assertThat(webhook.getStatus()).isEqualTo(200);
  }

  @Test
  void passesEverythingThroughWhenDisabled() throws Exception {
    LoadSheddingFilter filter = filter(1, false);
    MockHttpServletResponse inner = new MockHttpServletResponse();
    FilterChain nested =
        (request, response) ->
            filter.doFilter(
                new MockHttpServletRequest("GET", "/api/v1/products"),
                inner,
                new MockFilterChain());

    filter.doFilter(
        new MockHttpServletRequest("GET", "/api/v1/products"),
        new MockHttpServletResponse(),
        nested);

    assertThat(inner.getStatus()).isEqualTo(200);
  }
}
