package com.marketplace.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.auth.entity.RefreshSession;
import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.RefreshSessionRepository;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.security.SecureTokenService;
import com.marketplace.auth.service.RefreshSessionService;
import com.marketplace.common.exception.InvalidTokenException;
import com.marketplace.common.security.JwtService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class RefreshSessionServiceTest {

  @Mock private RefreshSessionRepository repository;
  @Mock private UserRepository userRepository;
  @Mock private JwtService jwtService;

  private RefreshSessionService service;

  @BeforeEach
  void setUp() {
    service =
        new RefreshSessionService(
            repository, userRepository, jwtService, new SecureTokenService(), 7);
  }

  @Test
  void rotationKeepsTheSessionFamilyAndRevokesTheParent() {
    UUID userId = UUID.randomUUID();
    UUID parentId = UUID.randomUUID();
    UUID childId = UUID.randomUUID();
    String parentToken = "parent-token";
    String childToken = "child-token";
    RefreshSession parent =
        new RefreshSession(
            parentId, userId, parentId, sha256(parentToken), Instant.now().plusSeconds(600));
    when(userRepository.findById(userId))
        .thenReturn(Optional.of(new User("buyer@example.com", "hash", Role.BUYER)));
    when(jwtService.extractTokenId(parentToken)).thenReturn(parentId);
    when(repository.findForRotation(parentId)).thenReturn(Optional.of(parent));
    when(jwtService.generateRefreshToken(userId)).thenReturn(childToken);
    when(jwtService.extractTokenId(childToken)).thenReturn(childId);

    RefreshSessionService.Rotation rotation = service.rotate(parentToken);

    assertThat(rotation.token()).isEqualTo(childToken);
    assertThat(parent.isActive(Instant.now())).isFalse();
    ArgumentCaptor<RefreshSession> child = ArgumentCaptor.forClass(RefreshSession.class);
    verify(repository).save(child.capture());
    assertThat(child.getValue().getFamilyId()).isEqualTo(parentId);
  }

  @Test
  void reuseRevokesEverySessionInTheTokenFamily() {
    UUID userId = UUID.randomUUID();
    UUID sessionId = UUID.randomUUID();
    UUID familyId = UUID.randomUUID();
    RefreshSession session =
        new RefreshSession(
            sessionId, userId, familyId, sha256("old-token"), Instant.now().plusSeconds(600));
    session.revoke(Instant.now());
    when(userRepository.findById(userId))
        .thenReturn(Optional.of(new User("buyer@example.com", "hash", Role.BUYER)));
    when(jwtService.extractTokenId("old-token")).thenReturn(sessionId);
    when(repository.findForRotation(sessionId)).thenReturn(Optional.of(session));

    assertThatThrownBy(() -> service.rotate("old-token")).isInstanceOf(InvalidTokenException.class);

    verify(repository)
        .revokeFamily(
            org.mockito.ArgumentMatchers.eq(familyId), org.mockito.ArgumentMatchers.any());
  }

  @Test
  void rotationRevokesTheSessionFamilyWhenTheAccountIsDisabled() {
    UUID userId = UUID.randomUUID();
    UUID sessionId = UUID.randomUUID();
    UUID familyId = UUID.randomUUID();
    String token = "disabled-account-token";
    RefreshSession session =
        new RefreshSession(
            sessionId, userId, familyId, sha256(token), Instant.now().plusSeconds(600));
    User disabledUser = new User("disabled@example.com", "hash", Role.ADMIN);
    disabledUser.disable();
    when(jwtService.extractTokenId(token)).thenReturn(sessionId);
    when(repository.findForRotation(sessionId)).thenReturn(Optional.of(session));
    when(userRepository.findById(userId)).thenReturn(Optional.of(disabledUser));

    assertThatThrownBy(() -> service.rotate(token)).isInstanceOf(InvalidTokenException.class);

    verify(repository)
        .revokeFamily(
            org.mockito.ArgumentMatchers.eq(familyId), org.mockito.ArgumentMatchers.any());
  }

  private String sha256(String value) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException ex) {
      throw new AssertionError(ex);
    }
  }
}
