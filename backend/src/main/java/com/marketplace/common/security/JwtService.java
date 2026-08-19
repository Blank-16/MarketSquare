package com.marketplace.common.security;

import com.marketplace.common.exception.InvalidTokenException;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Issues and validates access/refresh JWTs. Access tokens are short-lived and carry the role claim;
 * refresh tokens carry only the subject.
 */
@Component
public class JwtService {

  private static final String CLAIM_ROLE = "role";
  private static final String CLAIM_TOKEN_TYPE = "type";
  private static final String TOKEN_TYPE_ACCESS = "access";
  private static final String TOKEN_TYPE_REFRESH = "refresh";
  private static final Set<String> ACCESS_ROLES = Set.of("BUYER", "SELLER", "ADMIN");

  private final SecretKey signingKey;
  private final long accessTokenTtlMinutes;
  private final long refreshTokenTtlDays;

  public JwtService(
      @Value("${marketplace.jwt.secret}") String secret,
      @Value("${marketplace.jwt.access-token-ttl-minutes}") long accessTokenTtlMinutes,
      @Value("${marketplace.jwt.refresh-token-ttl-days}") long refreshTokenTtlDays) {
    this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    this.accessTokenTtlMinutes = accessTokenTtlMinutes;
    this.refreshTokenTtlDays = refreshTokenTtlDays;
  }

  public String generateAccessToken(UUID userId, String role) {
    Instant now = Instant.now();
    return Jwts.builder()
        .subject(userId.toString())
        .claims(Map.of(CLAIM_ROLE, role, CLAIM_TOKEN_TYPE, TOKEN_TYPE_ACCESS))
        .issuedAt(Date.from(now))
        .expiration(Date.from(now.plus(accessTokenTtlMinutes, ChronoUnit.MINUTES)))
        .signWith(signingKey)
        .compact();
  }

  public String generateRefreshToken(UUID userId) {
    Instant now = Instant.now();
    return Jwts.builder()
        .id(UUID.randomUUID().toString())
        .subject(userId.toString())
        .claims(Map.of(CLAIM_TOKEN_TYPE, TOKEN_TYPE_REFRESH))
        .issuedAt(Date.from(now))
        .expiration(Date.from(now.plus(refreshTokenTtlDays, ChronoUnit.DAYS)))
        .signWith(signingKey)
        .compact();
  }

  public UUID extractTokenId(String token) {
    String tokenId = parseClaims(token).getId();
    if (tokenId == null) {
      throw new InvalidTokenException("Token has no session identifier");
    }
    try {
      return UUID.fromString(tokenId);
    } catch (IllegalArgumentException ex) {
      throw new InvalidTokenException("Token session identifier is malformed");
    }
  }

  public AccessPrincipal parseAccessToken(String token) {
    Claims claims = parseClaims(token);
    if (!TOKEN_TYPE_ACCESS.equals(claims.get(CLAIM_TOKEN_TYPE, String.class))) {
      throw new InvalidTokenException("Expected an access token");
    }

    String role = claims.get(CLAIM_ROLE, String.class);
    if (!ACCESS_ROLES.contains(role)) {
      throw new InvalidTokenException("Access token has an invalid role");
    }
    String subject = claims.getSubject();
    if (subject == null) {
      throw new InvalidTokenException("Access token subject is malformed");
    }
    try {
      return new AccessPrincipal(UUID.fromString(subject), role);
    } catch (IllegalArgumentException ex) {
      throw new InvalidTokenException("Access token subject is malformed");
    }
  }

  public void requireTokenType(String token, boolean expectRefresh) {
    String type = parseClaims(token).get(CLAIM_TOKEN_TYPE, String.class);
    String expected = expectRefresh ? TOKEN_TYPE_REFRESH : TOKEN_TYPE_ACCESS;
    if (!expected.equals(type)) {
      throw new InvalidTokenException(
          "Expected a " + expected + " token but received a " + type + " token");
    }
  }

  public UUID extractUserId(String token) {
    String subject = parseClaims(token).getSubject();
    if (subject == null) {
      throw new InvalidTokenException("Token subject is malformed");
    }
    try {
      return UUID.fromString(subject);
    } catch (IllegalArgumentException ex) {
      throw new InvalidTokenException("Token subject is malformed");
    }
  }

  private Claims parseClaims(String token) {
    try {
      return Jwts.parser().verifyWith(signingKey).build().parseSignedClaims(token).getPayload();
    } catch (ExpiredJwtException ex) {
      throw new InvalidTokenException("Token has expired");
    } catch (JwtException | IllegalArgumentException ex) {
      throw new InvalidTokenException("Token is malformed or has an invalid signature");
    }
  }

  public record AccessPrincipal(UUID userId, String role) {}
}
