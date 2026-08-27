package com.marketplace.administration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.administration.audit.AdminActionContext;
import com.marketplace.administration.audit.AdminAuditAction;
import com.marketplace.administration.audit.AdminAuditRecorder;
import com.marketplace.administration.audit.AdminRequestMetadata;
import com.marketplace.administration.dto.AdminInvitationAcceptRequest;
import com.marketplace.administration.dto.AdminInvitationRequest;
import com.marketplace.administration.invitation.AdminInvitation;
import com.marketplace.administration.invitation.AdminInvitationRepository;
import com.marketplace.administration.service.AdminInvitationService;
import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.security.SecureTokenService;
import com.marketplace.common.exception.InvalidRequestException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class AdminInvitationServiceTest {

  private static final Instant NOW = Instant.parse("2026-08-27T10:00:00Z");

  @Mock private AdminInvitationRepository invitationRepository;
  @Mock private UserRepository userRepository;
  @Mock private PasswordEncoder passwordEncoder;
  @Mock private SecureTokenService secureTokenService;
  @Mock private AdminAuditRecorder auditRecorder;

  private AdminInvitationService service;
  private UUID actorId;
  private AdminActionContext context;

  @BeforeEach
  void setUp() {
    service =
        new AdminInvitationService(
            invitationRepository,
            userRepository,
            passwordEncoder,
            secureTokenService,
            auditRecorder,
            Clock.fixed(NOW, ZoneOffset.UTC),
            24);
    actorId = UUID.randomUUID();
    context =
        new AdminActionContext(
            actorId,
            "Expand the operations team",
            new AdminRequestMetadata("request-id", "127.0.0.1", "test-agent"));
  }

  @Test
  void inviteStoresOnlyTheTokenHashAndAuditsTheAction() {
    stubSuperAdminActor();
    UUID invitationId = UUID.randomUUID();
    AdminInvitation savedInvitation = org.mockito.Mockito.mock(AdminInvitation.class);
    when(savedInvitation.getId()).thenReturn(invitationId);
    when(savedInvitation.getEmail()).thenReturn("operator@example.com");
    when(savedInvitation.getInvitedRole()).thenReturn(Role.ADMIN);
    when(savedInvitation.getInvitedBy()).thenReturn(actorId);
    when(savedInvitation.getExpiresAt()).thenReturn(NOW.plusSeconds(86_400));
    when(savedInvitation.getCreatedAt()).thenReturn(NOW);
    when(secureTokenService.issue())
        .thenReturn(new SecureTokenService.IssuedToken("raw-activation-token", "token-hash"));
    when(invitationRepository.findUnresolvedByEmailForUpdate("operator@example.com"))
        .thenReturn(Optional.empty());
    when(invitationRepository.saveAndFlush(any(AdminInvitation.class))).thenReturn(savedInvitation);

    var response =
        service.invite(
            context,
            new AdminInvitationRequest(
                "Operator@Example.com", Role.ADMIN, "Expand the operations team"));

    assertThat(response.activationToken()).isEqualTo("raw-activation-token");
    ArgumentCaptor<AdminInvitation> invitation = ArgumentCaptor.forClass(AdminInvitation.class);
    verify(invitationRepository).saveAndFlush(invitation.capture());
    assertThat(invitation.getValue().getTokenHash()).isEqualTo("token-hash");
    assertThat(invitation.getValue().getEmail()).isEqualTo("operator@example.com");
    verify(auditRecorder)
        .record(
            context,
            AdminAuditAction.ADMIN_INVITED,
            "ADMIN_INVITATION",
            invitationId.toString(),
            null,
            Role.ADMIN.name());
  }

  @Test
  void inviteRejectsBuyerAndSellerRoles() {
    stubSuperAdminActor();
    assertThatThrownBy(
            () ->
                service.invite(
                    context,
                    new AdminInvitationRequest(
                        "buyer@example.com", Role.BUYER, "Not a staff role")))
        .isInstanceOf(InvalidRequestException.class);
  }

  @Test
  void acceptCreatesTheInvitedRoleAndConsumesTheInvitation() {
    String rawToken = "a".repeat(43);
    UUID administratorId = UUID.randomUUID();
    AdminInvitation invitation = org.mockito.Mockito.mock(AdminInvitation.class);
    User createdUser = org.mockito.Mockito.mock(User.class);
    when(secureTokenService.hash(rawToken)).thenReturn("token-hash");
    when(secureTokenService.matches(rawToken, "token-hash")).thenReturn(true);
    when(invitationRepository.findByTokenHashForUpdate("token-hash"))
        .thenReturn(Optional.of(invitation));
    when(invitation.getTokenHash()).thenReturn("token-hash");
    when(invitation.isUsable(NOW)).thenReturn(true);
    when(invitation.getEmail()).thenReturn("operator@example.com");
    when(invitation.getInvitedRole()).thenReturn(Role.ADMIN);
    when(passwordEncoder.encode("a-strong-new-password")).thenReturn("password-hash");
    when(userRepository.saveAndFlush(any(User.class))).thenReturn(createdUser);
    when(createdUser.getId()).thenReturn(administratorId);

    service.accept(
        new AdminInvitationAcceptRequest(rawToken, "a-strong-new-password"),
        new AdminRequestMetadata("request-id", "127.0.0.1", "test-agent"));

    ArgumentCaptor<User> user = ArgumentCaptor.forClass(User.class);
    verify(userRepository).saveAndFlush(user.capture());
    assertThat(user.getValue().getUsername()).isEqualTo("operator@example.com");
    assertThat(user.getValue().getRole()).isEqualTo(Role.ADMIN);
    verify(invitation).accept(NOW);
    verify(auditRecorder)
        .record(
            any(AdminActionContext.class),
            eq(AdminAuditAction.ADMIN_INVITATION_ACCEPTED),
            eq("ADMINISTRATOR"),
            eq(administratorId.toString()),
            eq("INVITED"),
            eq("ACTIVE"));
  }

  private void stubSuperAdminActor() {
    when(userRepository.findByIdForUpdate(actorId))
        .thenReturn(Optional.of(new User("owner@example.com", "hash", Role.SUPER_ADMIN)));
  }
}
