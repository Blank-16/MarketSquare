package com.marketplace.auth.controller;

import com.marketplace.auth.dto.AuthResponse;
import com.marketplace.auth.dto.ChangePasswordRequest;
import com.marketplace.auth.dto.LoginRequest;
import com.marketplace.auth.dto.RegisterRequest;
import com.marketplace.auth.service.AuthService;
import com.marketplace.auth.service.RefreshSessionService;
import com.marketplace.common.exception.InvalidTokenException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.Arrays;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

  private static final String REFRESH_COOKIE_NAME = "refreshToken";

  private final AuthService authService;
  private final RefreshSessionService refreshSessionService;
  private final boolean secureCookies;
  private final int refreshCookieMaxAgeSeconds;

  public AuthController(
      AuthService authService,
      RefreshSessionService refreshSessionService,
      @Value("${marketplace.auth.secure-cookies:false}") boolean secureCookies,
      @Value("${marketplace.jwt.refresh-token-ttl-days}") long refreshTokenTtlDays) {
    this.authService = authService;
    this.refreshSessionService = refreshSessionService;
    this.secureCookies = secureCookies;
    this.refreshCookieMaxAgeSeconds =
        Math.toIntExact(java.time.Duration.ofDays(refreshTokenTtlDays).toSeconds());
  }

  @PostMapping("/register")
  public ResponseEntity<AuthResponse> register(
      @Valid @RequestBody RegisterRequest request, HttpServletResponse response) {
    AuthResponse authResponse = authService.register(request);
    attachRefreshCookie(response, refreshSessionService.issue(authResponse.userId()));
    return ResponseEntity.ok(authResponse);
  }

  @PostMapping("/login")
  public ResponseEntity<AuthResponse> login(
      @Valid @RequestBody LoginRequest request, HttpServletResponse response) {
    AuthResponse authResponse = authService.login(request);
    attachRefreshCookie(response, refreshSessionService.issue(authResponse.userId()));
    return ResponseEntity.ok(authResponse);
  }

  @PostMapping("/refresh")
  public ResponseEntity<AuthResponse> refresh(
      HttpServletRequest request, HttpServletResponse response) {
    String refreshToken =
        readRefreshCookie(request)
            .orElseThrow(() -> new InvalidTokenException("No refresh token present"));
    RefreshSessionService.Rotation rotation = refreshSessionService.rotate(refreshToken);
    attachRefreshCookie(response, rotation.token());
    return ResponseEntity.ok(authService.refresh(rotation.userId()));
  }

  @PostMapping("/logout")
  public ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response) {
    readRefreshCookie(request).ifPresent(refreshSessionService::revoke);
    expireRefreshCookie(response);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/change-password")
  public ResponseEntity<Void> changePassword(
      @AuthenticationPrincipal UUID userId,
      @Valid @RequestBody ChangePasswordRequest request,
      HttpServletResponse response) {
    authService.changePassword(userId, request);
    refreshSessionService.revokeAll(userId);
    expireRefreshCookie(response);
    return ResponseEntity.noContent().build();
  }

  private void attachRefreshCookie(HttpServletResponse response, String refreshToken) {
    Cookie cookie = new Cookie(REFRESH_COOKIE_NAME, refreshToken);
    cookie.setHttpOnly(true);
    cookie.setSecure(secureCookies);
    cookie.setPath("/api/v1/auth");
    cookie.setMaxAge(refreshCookieMaxAgeSeconds);
    cookie.setAttribute("SameSite", "Strict");
    response.addCookie(cookie);
  }

  private void expireRefreshCookie(HttpServletResponse response) {
    Cookie expired = new Cookie(REFRESH_COOKIE_NAME, "");
    expired.setHttpOnly(true);
    expired.setSecure(secureCookies);
    expired.setPath("/api/v1/auth");
    expired.setMaxAge(0);
    expired.setAttribute("SameSite", "Strict");
    response.addCookie(expired);
  }

  private java.util.Optional<String> readRefreshCookie(HttpServletRequest request) {
    if (request.getCookies() == null) {
      return java.util.Optional.empty();
    }
    return Arrays.stream(request.getCookies())
        .filter(c -> REFRESH_COOKIE_NAME.equals(c.getName()))
        .map(Cookie::getValue)
        .findFirst();
  }
}
