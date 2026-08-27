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
import java.util.Collection;
import java.util.Date;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Issues and validates access/refresh JWTs. Access tokens carry the role and bounded permission
 * claims; refresh tokens carry only the subject.
 */
@Component
public class JwtService {

  private static final String CLAIM_ROLE = "role";
  private static final String CLAIM_PERMISSIONS = "permissions";
  private static final String CLAIM_AUTH_VERSION = "authVersion";
  private static final String CLAIM_TOKEN_TYPE = "type";
  private static final String TOKEN_TYPE_ACCESS = "access";
  private static final String TOKEN_TYPE_REFRESH = "refresh";
  private static final Set<String> ACCESS_ROLES = Set.of("BUYER", "SELLER", "ADMIN", "SUPER_ADMIN");
  private static final Pattern AUTHORITY_PATTERN = Pattern.compile("[a-z][a-z0-9:.-]{0,63}");
  private static final int MAX_AUTHORITIES = 32;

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

  public String generateAccessToken(
      UUID userId, String role, Collection<String> permissions, long authVersion) {
    if (!ACCESS_ROLES.contains(role)) {
      throw new IllegalArgumentException("Access token role is not supported");
    }
    if (authVersion < 0) {
      throw new IllegalArgumentException("Access token authentication version is invalid");
    }
    Set<String> normalizedPermissions = normalizePermissions(permissions);
    Instant now = Instant.now();
    return Jwts.builder()
        .subject(userId.toString())
        .claims(
            Map.of(
                CLAIM_ROLE,
                role,
                CLAIM_PERMISSIONS,
                normalizedPermissions.stream().sorted().toList(),
                CLAIM_AUTH_VERSION,
                authVersion,
                CLAIM_TOKEN_TYPE,
                TOKEN_TYPE_ACCESS))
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
    Set<String> permissions = parsePermissions(claims.get(CLAIM_PERMISSIONS));
    long authVersion = parseAuthVersion(claims.get(CLAIM_AUTH_VERSION));
    String subject = claims.getSubject();
    if (subject == null) {
      throw new InvalidTokenException("Access token subject is malformed");
    }
    try {
      return new AccessPrincipal(UUID.fromString(subject), role, permissions, authVersion);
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

  private Set<String> parsePermissions(Object claim) {
    if (!(claim instanceof Collection<?> permissions)) {
      throw new InvalidTokenException("Access token permissions are malformed");
    }
    try {
      return normalizePermissions(
          permissions.stream()
              .map(
                  permission -> {
                    if (!(permission instanceof String value)) {
                      throw new IllegalArgumentException("Permission must be a string");
                    }
                    return value;
                  })
              .toList());
    } catch (IllegalArgumentException ex) {
      throw new InvalidTokenException("Access token permissions are malformed");
    }
  }

  private Set<String> normalizePermissions(Collection<String> permissions) {
    if (permissions == null || permissions.size() > MAX_AUTHORITIES) {
      throw new IllegalArgumentException("Access token has too many permissions");
    }
    Set<String> normalized = new LinkedHashSet<>();
    for (String permission : permissions) {
      if (permission == null || !AUTHORITY_PATTERN.matcher(permission).matches()) {
        throw new IllegalArgumentException("Access token permission is malformed");
      }
      if (!normalized.add(permission)) {
        throw new IllegalArgumentException("Access token contains duplicate permissions");
      }
    }
    return Set.copyOf(normalized);
  }

  private long parseAuthVersion(Object claim) {
    if (!(claim instanceof Number value) || value.longValue() < 0) {
      throw new InvalidTokenException("Access token authentication version is malformed");
    }
    return value.longValue();
  }

  public record AccessPrincipal(
      UUID userId, String role, Set<String> permissions, long authVersion) {
    public AccessPrincipal {
      permissions = Set.copyOf(permissions);
    }
  }
}
