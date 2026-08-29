package com.marketplace.auth.mfa;

import com.marketplace.auth.dto.AuthResponse;
import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.service.AuthenticatedSessionFactory;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.InvalidCredentialsException;
import com.marketplace.common.exception.InvalidRequestException;
import java.time.Clock;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.OptionalLong;
import java.util.UUID;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MfaService implements MfaEnrollmentStatusReader {

  private final UserRepository userRepository;
  private final MfaCredentialRepository credentialRepository;
  private final MfaRecoveryCodeRepository recoveryCodeRepository;
  private final MfaSecretCipher secretCipher;
  private final TotpService totpService;
  private final RecoveryCodeService recoveryCodeService;
  private final OtpAuthUriFactory otpAuthUriFactory;
  private final AuthenticatedSessionFactory sessionFactory;
  private final Clock clock;

  public MfaService(
      UserRepository userRepository,
      MfaCredentialRepository credentialRepository,
      MfaRecoveryCodeRepository recoveryCodeRepository,
      MfaSecretCipher secretCipher,
      TotpService totpService,
      RecoveryCodeService recoveryCodeService,
      OtpAuthUriFactory otpAuthUriFactory,
      AuthenticatedSessionFactory sessionFactory,
      Clock clock) {
    this.userRepository = userRepository;
    this.credentialRepository = credentialRepository;
    this.recoveryCodeRepository = recoveryCodeRepository;
    this.secretCipher = secretCipher;
    this.totpService = totpService;
    this.recoveryCodeService = recoveryCodeService;
    this.otpAuthUriFactory = otpAuthUriFactory;
    this.sessionFactory = sessionFactory;
    this.clock = clock;
  }

  @Override
  @Transactional(readOnly = true)
  public boolean isEnabled(UUID userId) {
    return userId != null
        && credentialRepository.existsByUserIdAndStatus(userId, MfaCredentialState.ENABLED);
  }

  @Transactional(readOnly = true)
  public MfaStatusResponse status(UUID userId) {
    requireStaff(userId);
    return credentialRepository
        .findById(userId)
        .map(
            credential ->
                new MfaStatusResponse(
                    credential.isEnabled(), credential.getStatus() == MfaCredentialState.PENDING))
        .orElseGet(() -> new MfaStatusResponse(false, false));
  }

  @Transactional
  public MfaEnrollmentResponse beginEnrollment(UUID userId) {
    User user = requireStaff(userId);
    MfaCredential credential = credentialRepository.findByUserIdForUpdate(userId).orElse(null);
    if (credential != null && credential.isEnabled()) {
      throw new ConflictException("MFA_ALREADY_ENABLED", "Multi-factor authentication is enabled");
    }

    byte[] secret = totpService.generateSecret();
    try {
      MfaSecretCipher.EncryptedSecret encryptedSecret = secretCipher.encrypt(userId, secret);
      Instant now = clock.instant();
      if (credential == null) {
        credential =
            new MfaCredential(userId, encryptedSecret.ciphertext(), encryptedSecret.nonce(), now);
      } else {
        credential.replacePendingSecret(encryptedSecret.ciphertext(), encryptedSecret.nonce(), now);
      }
      credentialRepository.save(credential);
      String encodedSecret = Base32Codec.encode(secret);
      return new MfaEnrollmentResponse(
          encodedSecret, otpAuthUriFactory.create(user.getUsername(), encodedSecret));
    } finally {
      Arrays.fill(secret, (byte) 0);
    }
  }

  @Transactional(
      noRollbackFor = {InvalidMfaCodeException.class, MfaVerificationThrottledException.class})
  public MfaEnrollmentVerificationResponse completeEnrollment(UUID userId, String code) {
    User user = requireStaff(userId);
    MfaCredential credential = requireCredentialForUpdate(userId);
    if (credential.getStatus() != MfaCredentialState.PENDING) {
      throw new ConflictException("MFA_ALREADY_ENABLED", "Multi-factor authentication is enabled");
    }
    Instant now = clock.instant();
    long verifiedCounter = verifyTotp(credential, code, now);
    credential.enable(verifiedCounter, now);

    recoveryCodeRepository.deleteAllByUserId(userId);
    List<RecoveryCodeService.IssuedRecoveryCode> issuedCodes = recoveryCodeService.issue();
    recoveryCodeRepository.saveAll(
        issuedCodes.stream().map(item -> new MfaRecoveryCode(userId, item.hash())).toList());
    AuthResponse session = sessionFactory.create(user, true, now);
    return new MfaEnrollmentVerificationResponse(
        session, issuedCodes.stream().map(RecoveryCodeService.IssuedRecoveryCode::value).toList());
  }

  @Transactional(
      noRollbackFor = {InvalidMfaCodeException.class, MfaVerificationThrottledException.class})
  public AuthResponse verifyTotp(UUID userId, String code) {
    User user = requireStaff(userId);
    MfaCredential credential = requireEnabledCredentialForUpdate(userId);
    Instant now = clock.instant();
    long verifiedCounter = verifyTotp(credential, code, now);
    credential.recordSuccessfulTotp(verifiedCounter, now);
    return sessionFactory.create(user, true, now);
  }

  @Transactional(
      noRollbackFor = {InvalidMfaCodeException.class, MfaVerificationThrottledException.class})
  public AuthResponse verifyRecoveryCode(UUID userId, String recoveryCode) {
    User user = requireStaff(userId);
    MfaCredential credential = requireEnabledCredentialForUpdate(userId);
    Instant now = clock.instant();
    rejectBlockedCredential(credential, now);
    String codeHash = recoveryCodeService.hash(recoveryCode);
    MfaRecoveryCode storedCode =
        recoveryCodeRepository.findUnusedForUpdate(userId, codeHash).orElse(null);
    if (storedCode == null) {
      rejectInvalidCode(credential, now);
    }
    storedCode.use(now);
    credential.recordSuccessfulRecoveryCode(now);
    return sessionFactory.create(user, true, now);
  }

  private long verifyTotp(MfaCredential credential, String code, Instant now) {
    rejectBlockedCredential(credential, now);
    byte[] secret =
        secretCipher.decrypt(
            credential.getUserId(), credential.getEncryptedSecret(), credential.getSecretNonce());
    try {
      OptionalLong counter =
          totpService.findMatchingCounter(secret, code, credential.getLastVerifiedCounter());
      if (counter.isEmpty()) {
        rejectInvalidCode(credential, now);
      }
      return counter.orElseThrow();
    } finally {
      Arrays.fill(secret, (byte) 0);
    }
  }

  private void rejectBlockedCredential(MfaCredential credential, Instant now) {
    if (credential.isBlocked(now)) {
      throw new MfaVerificationThrottledException();
    }
  }

  private void rejectInvalidCode(MfaCredential credential, Instant now) {
    credential.recordFailedAttempt(now);
    if (credential.isBlocked(now)) {
      throw new MfaVerificationThrottledException();
    }
    throw new InvalidMfaCodeException();
  }

  private User requireStaff(UUID userId) {
    User user =
        userRepository
            .findById(userId)
            .filter(User::isEnabled)
            .orElseThrow(InvalidCredentialsException::new);
    if (user.getRole() != Role.ADMIN && user.getRole() != Role.SUPER_ADMIN) {
      throw new AccessDeniedException("MFA enrollment is restricted to administrative staff");
    }
    return user;
  }

  private MfaCredential requireCredentialForUpdate(UUID userId) {
    return credentialRepository
        .findByUserIdForUpdate(userId)
        .orElseThrow(
            () ->
                new InvalidRequestException(
                    "MFA_NOT_ENROLLED", "Multi-factor authentication is not enrolled"));
  }

  private MfaCredential requireEnabledCredentialForUpdate(UUID userId) {
    MfaCredential credential = requireCredentialForUpdate(userId);
    if (!credential.isEnabled()) {
      throw new InvalidRequestException(
          "MFA_ENROLLMENT_INCOMPLETE", "Multi-factor authentication enrollment is incomplete");
    }
    return credential;
  }
}
