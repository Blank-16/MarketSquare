package com.marketplace.administration;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.administration.audit.AdminActionContext;
import com.marketplace.administration.audit.AdminAuditAction;
import com.marketplace.administration.audit.AdminAuditRecorder;
import com.marketplace.administration.audit.AdminRequestMetadata;
import com.marketplace.administration.service.AdministratorLifecycleService;
import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.service.RefreshSessionService;
import com.marketplace.common.exception.InvalidRequestException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AdministratorLifecycleServiceTest {

  @Mock private UserRepository userRepository;
  @Mock private RefreshSessionService refreshSessionService;
  @Mock private AdminAuditRecorder auditRecorder;

  private AdministratorLifecycleService service;
  private UUID actorId;
  private AdminActionContext context;

  @BeforeEach
  void setUp() {
    service =
        new AdministratorLifecycleService(userRepository, refreshSessionService, auditRecorder);
    actorId = UUID.randomUUID();
    context =
        new AdminActionContext(
            actorId,
            "Offboarding approved by security",
            new AdminRequestMetadata("request-id", "127.0.0.1", "test-agent"));
  }

  @Test
  void disableRevokesSessionsAndWritesAuditEvent() {
    UUID targetId = UUID.randomUUID();
    User actor = activeSuperAdmin(actorId);
    User target = org.mockito.Mockito.mock(User.class);
    when(target.getRole()).thenReturn(Role.ADMIN);
    when(target.isEnabled()).thenReturn(true);
    when(userRepository.findById(actorId)).thenReturn(Optional.of(actor));
    when(userRepository.findById(targetId)).thenReturn(Optional.of(target));
    when(userRepository.findByIdForUpdate(actorId)).thenReturn(Optional.of(actor));
    when(userRepository.findByIdForUpdate(targetId)).thenReturn(Optional.of(target));

    service.disable(targetId, context);

    verify(target).disable();
    verify(refreshSessionService).revokeAll(targetId);
    verify(auditRecorder)
        .record(
            context,
            AdminAuditAction.ADMIN_DISABLED,
            "ADMINISTRATOR",
            targetId.toString(),
            "ACTIVE",
            "DISABLED");
  }

  @Test
  void disableRejectsSelfDeactivation() {
    assertThatThrownBy(() -> service.disable(actorId, context))
        .isInstanceOf(InvalidRequestException.class);

    verify(refreshSessionService, never()).revokeAll(actorId);
  }

  @Test
  void disableLocksSuperAdminsTogetherAndPreservesAnActiveOwner() {
    UUID targetId = UUID.randomUUID();
    User actor = activeSuperAdmin(actorId);
    when(actor.getId()).thenReturn(actorId);
    User target = org.mockito.Mockito.mock(User.class);
    when(target.getId()).thenReturn(targetId);
    when(target.getRole()).thenReturn(Role.SUPER_ADMIN);
    when(target.isEnabled()).thenReturn(true);
    when(userRepository.findById(actorId)).thenReturn(Optional.of(actor));
    when(userRepository.findById(targetId)).thenReturn(Optional.of(target));
    when(userRepository.lockAllByRole(Role.SUPER_ADMIN)).thenReturn(List.of(actor, target));

    service.disable(targetId, context);

    verify(target).disable();
    verify(refreshSessionService).revokeAll(targetId);
    verify(actor, never()).disable();
  }

  private User activeSuperAdmin(UUID userId) {
    User actor = org.mockito.Mockito.mock(User.class);
    when(actor.getRole()).thenReturn(Role.SUPER_ADMIN);
    when(actor.isEnabled()).thenReturn(true);
    return actor;
  }
}
