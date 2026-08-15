package com.marketplace.common.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Propagates a correlation ID through MDC so every log line for a request can be traced end to end. */
@Component
public class CorrelationIdFilter extends OncePerRequestFilter {

    private static final String HEADER_NAME = "X-Correlation-Id";
    private static final String MDC_KEY = "correlationId";
    private static final int MAX_LENGTH = 100;

    // A client-supplied correlation ID flows straight into every log line for the request and is
    // echoed back in a response header. Without validation, that's an open door for log-forging
    // (embedding characters that make injected text look like separate log lines) — restricting
    // it to a conservative charset closes that off without rejecting legitimate trace IDs from
    // upstream proxies or other services.
    private static final Pattern SAFE_CORRELATION_ID = Pattern.compile("^[a-zA-Z0-9._-]{1,100}$");

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String correlationId = Optional.ofNullable(request.getHeader(HEADER_NAME))
                .filter(this::isSafe)
                .orElseGet(() -> UUID.randomUUID().toString());
        MDC.put(MDC_KEY, correlationId);
        response.setHeader(HEADER_NAME, correlationId);
        try {
            chain.doFilter(request, response);
        } finally {
            MDC.remove(MDC_KEY);
        }
    }

    private boolean isSafe(String value) {
        return value.length() <= MAX_LENGTH && SAFE_CORRELATION_ID.matcher(value).matches();
    }
}
