package com.marketplace.administration.service;

import com.marketplace.administration.audit.AdminActionContext;
import com.marketplace.administration.audit.AdminAuditAction;
import com.marketplace.administration.audit.AdminAuditRecorder;
import com.marketplace.administration.audit.AdminRequestMetadata;
import com.marketplace.administration.dto.AdminInvitationAcceptRequest;
import com.marketplace.administration.dto.AdminInvitationCreatedResponse;
import com.marketplace.administration.dto.AdminInvitationRequest;
import com.marketplace.administration.dto.AdminInvitationResponse;
import com.marketplace.administration.dto.AdminInvitationStatus;
import com.marketplace.administration.invitation.AdminInvitation;
import com.marketplace.administration.invitation.AdminInvitationRepository;
import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.security.SecureTokenService;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.InvalidCredentialsException;
import com.marketplace.common.exception.InvalidRequestException;
import com.marketplace.common.exception.InvalidTokenException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.web.PageableSupport;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminInvitationService {

  private static final Set<Role> INVITABLE_ROLES = Set.of(Role.ADMIN, Role.SUPER_ADMIN);
  private static final long MINIMUM_TTL_HOURS = 1;
  private static final long MAXIMUM_TTL_HOURS = 168;

  private final AdminInvitationRepository invitationRepository;
  private final UserRepository userRepository;
  private final PasswordEncoder passwordEncoder;
  private final SecureTokenService secureTokenService;
  private final AdminAuditRecorder auditRecorder;
  private final Clock clock;
  private final long invitationTtlHours;

  public AdminInvitationService(
      AdminInvitationRepository invitationRepository,
      UserRepository userRepository,
      PasswordEncoder passwordEncoder,
      SecureTokenService secureTokenService,
      AdminAuditRecorder auditRecorder,
      Clock clock,
      @Value("${marketplace.administration.invitation-ttl-hours:24}") long invitationTtlHours) {
    this.invitationRepository = invitationRepository;
    this.userRepository = userRepository;
    this.passwordEncoder = passwordEncoder;
    this.secureTokenService = secureTokenService;
    this.auditRecorder = auditRecorder;
    this.clock = clock;
    if (invitationTtlHours < MINIMUM_TTL_HOURS || invitationTtlHours > MAXIMUM_TTL_HOURS) {
      throw new IllegalArgumentException(
          "Administrator invitation TTL must be between 1 and 168 hours");
    }
    this.invitationTtlHours = invitationTtlHours;
  }

  @Transactional
  public AdminInvitationCreatedResponse invite(
      AdminActionContext context, AdminInvitationRequest request) {
    requireActiveSuperAdmin(context.actorUserId());
    if (!INVITABLE_ROLES.contains(request.role())) {
      throw new InvalidRequestException(
          "INVALID_STAFF_ROLE", "Only administrator roles can be invited");
    }
    String email = normalizeEmail(request.email());
    Instant now = clock.instant();
    if (userRepository.existsByEmailIgnoreCase(email)) {
      throw new ConflictException("ACCOUNT_EXISTS", "An account already exists for this email");
    }
    invitationRepository
        .findUnresolvedByEmailForUpdate(email)
        .ifPresent(
            unresolved -> {
              if (unresolved.isUsable(now)) {
                throw new ConflictException(
                    "INVITATION_EXISTS", "An active administrator invitation already exists");
              }
              unresolved.revoke(now);
            });

    SecureTokenService.IssuedToken token = secureTokenService.issue();
    AdminInvitation invitation;
    try {
      invitation =
          invitationRepository.saveAndFlush(
              new AdminInvitation(
                  email,
                  request.role(),
                  token.hash(),
                  context.actorUserId(),
                  now.plus(invitationTtlHours, ChronoUnit.HOURS)));
    } catch (DataIntegrityViolationException ex) {
      throw new ConflictException(
          "INVITATION_EXISTS", "An active administrator invitation already exists");
    }
    auditRecorder.record(
        context,
        AdminAuditAction.ADMIN_INVITED,
        "ADMIN_INVITATION",
        invitation.getId().toString(),
        null,
        request.role().name());
    return new AdminInvitationCreatedResponse(toResponse(invitation, now), token.value());
  }

  @Transactional
  public void accept(AdminInvitationAcceptRequest request, AdminRequestMetadata metadata) {
    Instant now = clock.instant();
    String tokenHash = secureTokenService.hash(request.token());
    AdminInvitation invitation =
        invitationRepository
            .findByTokenHashForUpdate(tokenHash)
            .filter(
                candidate -> secureTokenService.matches(request.token(), candidate.getTokenHash()))
            .orElseThrow(() -> new InvalidTokenException("Administrator invitation is invalid"));
    if (!invitation.isUsable(now)) {
      throw new InvalidTokenException("Administrator invitation is invalid or expired");
    }
    if (userRepository.existsByEmailIgnoreCase(invitation.getEmail())) {
      throw new ConflictException("ACCOUNT_EXISTS", "An account already exists for this email");
    }

    User user =
        new User(
            invitation.getEmail(),
            passwordEncoder.encode(request.password()),
            invitation.getInvitedRole());
    try {
      user = userRepository.saveAndFlush(user);
    } catch (DataIntegrityViolationException ex) {
      throw new ConflictException("ACCOUNT_EXISTS", "An account already exists for this email");
    }
    invitation.accept(now);
    auditRecorder.record(
        new AdminActionContext(user.getId(), "Accepted administrator invitation", metadata),
        AdminAuditAction.ADMIN_INVITATION_ACCEPTED,
        "ADMINISTRATOR",
        user.getId().toString(),
        "INVITED",
        "ACTIVE");
  }

  @Transactional
  public void revoke(UUID invitationId, AdminActionContext context) {
    requireActiveSuperAdmin(context.actorUserId());
    AdminInvitation invitation =
        invitationRepository
            .findByIdForUpdate(invitationId)
            .orElseThrow(
                () ->
                    new ResourceNotFoundException(
                        "INVITATION_NOT_FOUND", "Administrator invitation does not exist"));
    if (invitation.getAcceptedAt() != null) {
      throw new ConflictException(
          "INVITATION_ACCEPTED", "An accepted invitation cannot be revoked");
    }
    if (invitation.getRevokedAt() != null) {
      return;
    }
    String previousStatus = invitationStatus(invitation, clock.instant()).name();
    invitation.revoke(clock.instant());
    auditRecorder.record(
        context,
        AdminAuditAction.ADMIN_INVITATION_REVOKED,
        "ADMIN_INVITATION",
        invitation.getId().toString(),
        previousStatus,
        AdminInvitationStatus.REVOKED.name());
  }

  @Transactional(readOnly = true)
  public Page<AdminInvitationResponse> findAll(Pageable pageable) {
    Pageable safePageable =
        PageableSupport.restrictedSort(
            pageable,
            Set.of("email", "createdAt", "expiresAt"),
            Sort.by(Sort.Direction.DESC, "createdAt"));
    Instant now = clock.instant();
    return invitationRepository
        .findAll(safePageable)
        .map(invitation -> toResponse(invitation, now));
  }

  private User requireActiveSuperAdmin(UUID userId) {
    return userRepository
        .findByIdForUpdate(userId)
        .filter(user -> user.isEnabled() && user.getRole() == Role.SUPER_ADMIN)
        .orElseThrow(InvalidCredentialsException::new);
  }

  private AdminInvitationResponse toResponse(AdminInvitation invitation, Instant now) {
    return new AdminInvitationResponse(
        invitation.getId(),
        invitation.getEmail(),
        invitation.getInvitedRole(),
        invitationStatus(invitation, now),
        invitation.getInvitedBy(),
        invitation.getExpiresAt(),
        invitation.getCreatedAt());
  }

  private AdminInvitationStatus invitationStatus(AdminInvitation invitation, Instant now) {
    if (invitation.getAcceptedAt() != null) {
      return AdminInvitationStatus.ACCEPTED;
    }
    if (invitation.getRevokedAt() != null) {
      return AdminInvitationStatus.REVOKED;
    }
    return invitation.getExpiresAt().isAfter(now)
        ? AdminInvitationStatus.PENDING
        : AdminInvitationStatus.EXPIRED;
  }

  private String normalizeEmail(String email) {
    return email.trim().toLowerCase(Locale.ROOT);
  }
}
