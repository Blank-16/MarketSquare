package com.marketplace.administration.service;

import com.marketplace.administration.audit.AdminActionContext;
import com.marketplace.administration.audit.AdminAuditAction;
import com.marketplace.administration.audit.AdminAuditRecorder;
import com.marketplace.administration.dto.AdministratorResponse;
import com.marketplace.auth.entity.AccountStatus;
import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.service.RefreshSessionService;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.InvalidCredentialsException;
import com.marketplace.common.exception.InvalidRequestException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.web.PageableSupport;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdministratorLifecycleService {

  private static final Set<Role> STAFF_ROLES = Set.of(Role.ADMIN, Role.SUPER_ADMIN);

  private final UserRepository userRepository;
  private final RefreshSessionService refreshSessionService;
  private final AdminAuditRecorder auditRecorder;

  public AdministratorLifecycleService(
      UserRepository userRepository,
      RefreshSessionService refreshSessionService,
      AdminAuditRecorder auditRecorder) {
    this.userRepository = userRepository;
    this.refreshSessionService = refreshSessionService;
    this.auditRecorder = auditRecorder;
  }

  @Transactional(readOnly = true)
  public Page<AdministratorResponse> findAll(Pageable pageable) {
    Pageable safePageable =
        PageableSupport.restrictedSort(
            pageable,
            Set.of("email", "createdAt", "updatedAt"),
            Sort.by(Sort.Direction.ASC, "email"));
    return userRepository.findByRoleIn(STAFF_ROLES, safePageable).map(this::toResponse);
  }

  @Transactional
  public AdministratorResponse disable(UUID targetUserId, AdminActionContext context) {
    if (targetUserId.equals(context.actorUserId())) {
      throw new InvalidRequestException(
          "SELF_DEACTIVATION_FORBIDDEN", "Administrators cannot disable their own account");
    }
    requireActiveSuperAdmin(context.actorUserId());
    User targetSnapshot = requireStaff(targetUserId);
    User target;
    if (targetSnapshot.getRole() == Role.SUPER_ADMIN) {
      List<User> superAdmins = userRepository.lockAllByRole(Role.SUPER_ADMIN);
      requireActiveSuperAdmin(context.actorUserId(), superAdmins);
      target = requireLockedSuperAdmin(targetUserId, superAdmins);
      if (!target.isEnabled()) {
        return toResponse(target);
      }
      long activeSuperAdmins = superAdmins.stream().filter(User::isEnabled).count();
      if (activeSuperAdmins <= 1) {
        throw new ConflictException(
            "LAST_SUPER_ADMIN", "The final active super administrator cannot be disabled");
      }
    } else {
      lockActiveSuperAdmin(context.actorUserId());
      target = lockStaff(targetUserId);
      if (!target.isEnabled()) {
        return toResponse(target);
      }
    }

    target.disable();
    refreshSessionService.revokeAll(targetUserId);
    auditRecorder.record(
        context,
        AdminAuditAction.ADMIN_DISABLED,
        "ADMINISTRATOR",
        targetUserId.toString(),
        AccountStatus.ACTIVE.name(),
        AccountStatus.DISABLED.name());
    return toResponse(target);
  }

  @Transactional
  public AdministratorResponse reactivate(UUID targetUserId, AdminActionContext context) {
    requireActiveSuperAdmin(context.actorUserId());
    User targetSnapshot = requireStaff(targetUserId);
    User target;
    if (targetSnapshot.getRole() == Role.SUPER_ADMIN) {
      List<User> superAdmins = userRepository.lockAllByRole(Role.SUPER_ADMIN);
      requireActiveSuperAdmin(context.actorUserId(), superAdmins);
      target = requireLockedSuperAdmin(targetUserId, superAdmins);
    } else {
      lockActiveSuperAdmin(context.actorUserId());
      target = lockStaff(targetUserId);
    }
    if (target.isEnabled()) {
      return toResponse(target);
    }
    target.reactivate();
    auditRecorder.record(
        context,
        AdminAuditAction.ADMIN_REACTIVATED,
        "ADMINISTRATOR",
        targetUserId.toString(),
        AccountStatus.DISABLED.name(),
        AccountStatus.ACTIVE.name());
    return toResponse(target);
  }

  private User requireActiveSuperAdmin(UUID userId) {
    return userRepository
        .findById(userId)
        .filter(user -> user.isEnabled() && user.getRole() == Role.SUPER_ADMIN)
        .orElseThrow(InvalidCredentialsException::new);
  }

  private User lockActiveSuperAdmin(UUID userId) {
    return userRepository
        .findByIdForUpdate(userId)
        .filter(user -> user.isEnabled() && user.getRole() == Role.SUPER_ADMIN)
        .orElseThrow(InvalidCredentialsException::new);
  }

  private void requireActiveSuperAdmin(UUID userId, List<User> superAdmins) {
    superAdmins.stream()
        .filter(user -> user.getId().equals(userId) && user.isEnabled())
        .findFirst()
        .orElseThrow(InvalidCredentialsException::new);
  }

  private User requireLockedSuperAdmin(UUID userId, List<User> superAdmins) {
    return superAdmins.stream()
        .filter(user -> user.getId().equals(userId))
        .findFirst()
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "ADMINISTRATOR_NOT_FOUND", "Administrator does not exist"));
  }

  private User lockStaff(UUID userId) {
    return userRepository
        .findByIdForUpdate(userId)
        .filter(user -> STAFF_ROLES.contains(user.getRole()))
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "ADMINISTRATOR_NOT_FOUND", "Administrator does not exist"));
  }

  private User requireStaff(UUID userId) {
    return userRepository
        .findById(userId)
        .filter(user -> STAFF_ROLES.contains(user.getRole()))
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "ADMINISTRATOR_NOT_FOUND", "Administrator does not exist"));
  }

  private AdministratorResponse toResponse(User user) {
    return new AdministratorResponse(
        user.getId(),
        user.getUsername(),
        user.getRole(),
        user.getAccountStatus(),
        user.getCreatedAt(),
        user.getUpdatedAt());
  }
}
