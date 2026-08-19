package com.marketplace.common.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketplace.common.dto.ErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

/**
 * Without this, Spring Security's default entry point returns an empty 401/403 body for any request
 * rejected at the filter-chain level (missing/invalid token) — {@link
 * com.marketplace.common.exception.GlobalExceptionHandler} only sees exceptions thrown from inside
 * a controller method, never ones raised by {@code authorizeHttpRequests}. This keeps the error
 * contract consistent regardless of which layer rejected the request.
 */
@Component
public class RestAuthenticationEntryPoint implements AuthenticationEntryPoint {

  private final ObjectMapper objectMapper;

  public RestAuthenticationEntryPoint(ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
  }

  @Override
  public void commence(
      HttpServletRequest request,
      HttpServletResponse response,
      AuthenticationException authException)
      throws IOException {
    response.setStatus(HttpStatus.UNAUTHORIZED.value());
    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
    ErrorResponse body =
        ErrorResponse.of(
            "UNAUTHENTICATED", "Authentication is required to access this resource", List.of());
    objectMapper.writeValue(response.getWriter(), body);
  }
}
