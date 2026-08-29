package com.marketplace.auth.mfa;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.auth.dto.AuthResponse;
import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.service.AuthenticatedSessionFactory;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MfaServiceTest {

  private static final UUID USER_ID = UUID.fromString("10000000-0000-0000-0000-000000000001");
  private static final Instant NOW = Instant.parse("2026-08-24T10:00:00Z");

  @Mock private UserRepository userRepository;
  @Mock private MfaCredentialRepository credentialRepository;
  @Mock private MfaRecoveryCodeRepository recoveryCodeRepository;
  @Mock private MfaSecretCipher secretCipher;
  @Mock private TotpService totpService;
  @Mock private RecoveryCodeService recoveryCodeService;
  @Mock private OtpAuthUriFactory otpAuthUriFactory;
  @Mock private AuthenticatedSessionFactory sessionFactory;

  private MfaService service;
  private User staffUser;

  @BeforeEach
  void setUp() {
    service =
        new MfaService(
            userRepository,
            credentialRepository,
            recoveryCodeRepository,
            secretCipher,
            totpService,
            recoveryCodeService,
            otpAuthUriFactory,
            sessionFactory,
            Clock.fixed(NOW, ZoneOffset.UTC));
    staffUser = new User("owner@example.com", "hash", Role.SUPER_ADMIN);
    when(userRepository.findById(USER_ID)).thenReturn(Optional.of(staffUser));
  }

  @Test
  void beginEnrollmentPersistsCiphertextAndReturnsProvisioningMaterial() {
    byte[] plaintext = new byte[TotpService.SECRET_BYTES];
    java.util.Arrays.fill(plaintext, (byte) 7);
    byte[] ciphertext = new byte[36];
    byte[] nonce = new byte[12];
    when(credentialRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.empty());
    when(totpService.generateSecret()).thenReturn(plaintext);
    when(secretCipher.encrypt(USER_ID, plaintext))
        .thenReturn(new MfaSecretCipher.EncryptedSecret(ciphertext, nonce));
    when(otpAuthUriFactory.create(any(), any())).thenReturn("otpauth://provisioning-uri");

    MfaEnrollmentResponse response = service.beginEnrollment(USER_ID);

    ArgumentCaptor<MfaCredential> credentialCaptor = ArgumentCaptor.forClass(MfaCredential.class);
    verify(credentialRepository).save(credentialCaptor.capture());
    assertThat(credentialCaptor.getValue().getEncryptedSecret()).isEqualTo(ciphertext);
    assertThat(response.secret()).isNotBlank();
    assertThat(response.otpAuthUri()).isEqualTo("otpauth://provisioning-uri");
    assertThat(plaintext).containsOnly((byte) 0);
  }

  @Test
  void completeEnrollmentEnablesCredentialAndReturnsRecoveryCodesOnce() {
    MfaCredential credential = pendingCredential();
    byte[] plaintext = new byte[TotpService.SECRET_BYTES];
    AuthResponse steppedUpSession =
        new AuthResponse(
            USER_ID,
            "owner@example.com",
            "SUPER_ADMIN",
            List.of("administrators:manage"),
            "access-token",
            true,
            true);
    when(credentialRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.of(credential));
    when(secretCipher.decrypt(
            USER_ID, credential.getEncryptedSecret(), credential.getSecretNonce()))
        .thenReturn(plaintext);
    when(totpService.findMatchingCounter(plaintext, "123456", null))
        .thenReturn(OptionalLong.of(42));
    when(recoveryCodeService.issue())
        .thenReturn(
            List.of(
                new RecoveryCodeService.IssuedRecoveryCode("ABCD-EFGHIJKL2345", "a".repeat(64)),
                new RecoveryCodeService.IssuedRecoveryCode("BCDE-FGHIJKLM3456", "b".repeat(64))));
    when(sessionFactory.create(staffUser, true, NOW)).thenReturn(steppedUpSession);

    MfaEnrollmentVerificationResponse response = service.completeEnrollment(USER_ID, "123456");

    assertThat(credential.isEnabled()).isTrue();
    assertThat(credential.getLastVerifiedCounter()).isEqualTo(42);
    assertThat(response.session()).isSameAs(steppedUpSession);
    assertThat(response.recoveryCodes()).containsExactly("ABCD-EFGHIJKL2345", "BCDE-FGHIJKLM3456");
    verify(recoveryCodeRepository).deleteAllByUserId(USER_ID);
    verify(recoveryCodeRepository).saveAll(any());
  }

  @Test
  void rejectsAnInvalidTotpWithoutIssuingASession() {
    MfaCredential credential = pendingCredential();
    byte[] plaintext = new byte[TotpService.SECRET_BYTES];
    when(credentialRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.of(credential));
    when(secretCipher.decrypt(
            USER_ID, credential.getEncryptedSecret(), credential.getSecretNonce()))
        .thenReturn(plaintext);
    when(totpService.findMatchingCounter(plaintext, "000000", null))
        .thenReturn(OptionalLong.empty());

    assertThatThrownBy(() -> service.completeEnrollment(USER_ID, "000000"))
        .isInstanceOf(InvalidMfaCodeException.class);
  }

  @Test
  void consumesARecoveryCodeBeforeIssuingStepUpSession() {
    MfaCredential credential = pendingCredential();
    credential.enable(10, NOW.minusSeconds(30));
    MfaRecoveryCode recoveryCode = new MfaRecoveryCode(USER_ID, "c".repeat(64));
    AuthResponse steppedUpSession =
        new AuthResponse(
            USER_ID, "owner@example.com", "SUPER_ADMIN", List.of(), "access-token", true, true);
    when(credentialRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.of(credential));
    when(recoveryCodeService.hash("ABCD-EFGHIJKL2345")).thenReturn("c".repeat(64));
    when(recoveryCodeRepository.findUnusedForUpdate(USER_ID, "c".repeat(64)))
        .thenReturn(Optional.of(recoveryCode));
    when(sessionFactory.create(staffUser, true, NOW)).thenReturn(steppedUpSession);

    AuthResponse response = service.verifyRecoveryCode(USER_ID, "ABCD-EFGHIJKL2345");

    assertThat(recoveryCode.isUsed()).isTrue();
    assertThat(response).isSameAs(steppedUpSession);
  }

  private MfaCredential pendingCredential() {
    return new MfaCredential(USER_ID, new byte[36], new byte[12], NOW.minusSeconds(60));
  }
}
