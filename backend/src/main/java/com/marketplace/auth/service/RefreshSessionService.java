package com.marketplace.auth.service;

import com.marketplace.auth.entity.RefreshSession;
import com.marketplace.auth.repository.RefreshSessionRepository;
import com.marketplace.common.exception.InvalidTokenException;
import com.marketplace.common.security.JwtService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RefreshSessionService {

  private final RefreshSessionRepository repository;
  private final JwtService jwtService;
  private final long ttlDays;

  public RefreshSessionService(
      RefreshSessionRepository repository,
      JwtService jwtService,
      @Value("${marketplace.jwt.refresh-token-ttl-days}") long ttlDays) {
    this.repository = repository;
    this.jwtService = jwtService;
    this.ttlDays = ttlDays;
  }

  @Transactional
  public String issue(UUID userId) {
    return issue(userId, null);
  }

  private String issue(UUID userId, UUID existingFamilyId) {
    String token = jwtService.generateRefreshToken(userId);
    UUID tokenId = jwtService.extractTokenId(token);
    UUID familyId = existingFamilyId == null ? tokenId : existingFamilyId;
    repository.save(
        new RefreshSession(
            tokenId,
            userId,
            familyId,
            sha256(token),
            Instant.now().plus(ttlDays, ChronoUnit.DAYS)));
    return token;
  }

  @Transactional(noRollbackFor = InvalidTokenException.class)
  public Rotation rotate(String token) {
    jwtService.requireTokenType(token, true);
    UUID tokenId = jwtService.extractTokenId(token);
    RefreshSession session =
        repository
            .findForRotation(tokenId)
            .orElseThrow(() -> new InvalidTokenException("Refresh session is not active"));
    Instant now = Instant.now();
    if (!session.isActive(now)
        || !MessageDigest.isEqual(
            session.getTokenHash().getBytes(StandardCharsets.US_ASCII),
            sha256(token).getBytes(StandardCharsets.US_ASCII))) {
      repository.revokeFamily(session.getFamilyId(), now);
      throw new InvalidTokenException("Refresh session reuse detected");
    }
    session.revoke(now);
    return new Rotation(session.getUserId(), issue(session.getUserId(), session.getFamilyId()));
  }

  @Transactional
  public void revoke(String token) {
    try {
      UUID tokenId = jwtService.extractTokenId(token);
      repository
          .findForRotation(tokenId)
          .ifPresent(session -> repository.revokeFamily(session.getFamilyId(), Instant.now()));
    } catch (InvalidTokenException ignored) {
      // Logout remains idempotent even when the browser presents an expired or malformed cookie.
    }
  }

  @Transactional
  public void revokeAll(UUID userId) {
    repository.revokeAllByUserId(userId, Instant.now());
  }

  @Scheduled(cron = "${marketplace.auth.session-cleanup-cron:0 15 3 * * *}")
  @Transactional
  public void purgeExpiredSessions() {
    repository.deleteByExpiresAtBefore(Instant.now());
  }

  private String sha256(String value) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest);
    } catch (NoSuchAlgorithmException ex) {
      throw new IllegalStateException("SHA-256 is unavailable", ex);
    }
  }

  public record Rotation(UUID userId, String token) {}
}
