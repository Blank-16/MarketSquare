package com.marketplace.administration.audit;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;

@Component
public class AdminRequestContextFactory {

  private static final int MAX_CORRELATION_ID_LENGTH = 64;
  private static final int MAX_IP_LENGTH = 64;
  private static final int MAX_USER_AGENT_LENGTH = 512;

  public AdminActionContext action(UUID actorUserId, String reason, HttpServletRequest request) {
    return new AdminActionContext(actorUserId, reason.trim(), metadata(request));
  }

  public AdminRequestMetadata metadata(HttpServletRequest request) {
    String correlationId =
        bounded(
            Optional.ofNullable(MDC.get("correlationId"))
                .orElseGet(() -> UUID.randomUUID().toString()),
            MAX_CORRELATION_ID_LENGTH);
    String sourceIp = bounded(request.getRemoteAddr(), MAX_IP_LENGTH);
    String userAgent = bounded(request.getHeader("User-Agent"), MAX_USER_AGENT_LENGTH);
    return new AdminRequestMetadata(correlationId, sourceIp, userAgent);
  }

  private String bounded(String value, int maxLength) {
    String sanitized =
        Optional.ofNullable(value)
            .filter(candidate -> !candidate.isBlank())
            .orElse("unknown")
            .replaceAll("[\\p{Cntrl}]", " ")
            .trim();
    return sanitized.length() <= maxLength ? sanitized : sanitized.substring(0, maxLength);
  }
}
