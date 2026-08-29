package com.marketplace.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.marketplace.auth.dto.ChangePasswordRequest;
import com.marketplace.auth.dto.LoginRequest;
import com.marketplace.auth.dto.RegisterRequest;
import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.mfa.MfaEnrollmentStatusReader;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.security.StaffPermission;
import com.marketplace.auth.service.AuthServiceImpl;
import com.marketplace.auth.service.AuthenticatedSessionFactory;
import com.marketplace.common.exception.EmailAlreadyRegisteredException;
import com.marketplace.common.exception.InvalidCredentialsException;
import com.marketplace.common.exception.InvalidRegistrationException;
import com.marketplace.common.security.JwtService;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class AuthServiceImplTest {

  @Mock private UserRepository userRepository;
  @Mock private PasswordEncoder passwordEncoder;
  @Mock private JwtService jwtService;
  @Mock private MfaEnrollmentStatusReader mfaStatusReader;

  private AuthServiceImpl authService;

  @BeforeEach
  void setUp() {
    authService =
        new AuthServiceImpl(
            userRepository,
            passwordEncoder,
            new AuthenticatedSessionFactory(jwtService),
            mfaStatusReader);
  }

  @Test
  void register_throwsWhenEmailAlreadyExists() {
    when(userRepository.existsByEmailIgnoreCase("seller@example.com")).thenReturn(true);

    RegisterRequest request = new RegisterRequest("seller@example.com", "password123", Role.SELLER);

    assertThatThrownBy(() -> authService.register(request))
        .isInstanceOf(EmailAlreadyRegisteredException.class);
  }

  @Test
  void register_rejectsSelfServiceAdminRegistration() {
    RegisterRequest request =
        new RegisterRequest("attacker@example.com", "password123", Role.ADMIN);

    assertThatThrownBy(() -> authService.register(request))
        .isInstanceOf(InvalidRegistrationException.class);

    verifyNoInteractions(userRepository);
  }

  @Test
  void login_throwsInvalidCredentials_whenPasswordDoesNotMatch() {
    User user = new User("buyer@example.com", "hashed", Role.BUYER);
    when(userRepository.findByEmailIgnoreCase("buyer@example.com")).thenReturn(Optional.of(user));
    when(passwordEncoder.matches("wrong-password", "hashed")).thenReturn(false);

    LoginRequest request = new LoginRequest("buyer@example.com", "wrong-password");

    assertThatThrownBy(() -> authService.login(request))
        .isInstanceOf(InvalidCredentialsException.class);
  }

  @Test
  void login_rejectsDisabledAccountsWithoutLeakingTheirStatus() {
    User user = new User("admin@example.com", "hashed", Role.ADMIN);
    user.disable();
    when(userRepository.findByEmailIgnoreCase("admin@example.com")).thenReturn(Optional.of(user));
    when(passwordEncoder.matches("correct-password", "hashed")).thenReturn(true);

    assertThatThrownBy(
            () -> authService.login(new LoginRequest("admin@example.com", "correct-password")))
        .isInstanceOf(InvalidCredentialsException.class);
  }

  @Test
  void login_returnsAccessToken_whenCredentialsAreValid() {
    User user = new User("buyer@example.com", "hashed", Role.BUYER);
    when(userRepository.findByEmailIgnoreCase("buyer@example.com")).thenReturn(Optional.of(user));
    when(passwordEncoder.matches("correct-password", "hashed")).thenReturn(true);
    when(jwtService.generateAccessToken(any(), any(), any(), anyLong())).thenReturn("signed-jwt");

    var response = authService.login(new LoginRequest("buyer@example.com", "correct-password"));

    assertThat(response.accessToken()).isEqualTo("signed-jwt");
    assertThat(response.role()).isEqualTo("BUYER");
    assertThat(response.permissions()).isEmpty();
  }

  @Test
  void login_returnsBoundedOperationalPermissionsForAdmin() {
    User user = new User("admin@example.com", "hashed", Role.ADMIN);
    when(userRepository.findByEmailIgnoreCase("admin@example.com")).thenReturn(Optional.of(user));
    when(passwordEncoder.matches("correct-password", "hashed")).thenReturn(true);
    when(jwtService.generateAccessToken(any(), any(), any(), anyLong())).thenReturn("signed-jwt");

    var response = authService.login(new LoginRequest("admin@example.com", "correct-password"));

    assertThat(response.permissions())
        .contains(StaffPermission.ADMIN_ACCESS.authority())
        .doesNotContain(StaffPermission.ADMINISTRATORS_MANAGE.authority());
  }

  @Test
  void register_rejectsSelfServiceSuperAdminRegistration() {
    RegisterRequest request =
        new RegisterRequest("owner@example.com", "password123", Role.SUPER_ADMIN);

    assertThatThrownBy(() -> authService.register(request))
        .isInstanceOf(InvalidRegistrationException.class);

    verifyNoInteractions(userRepository);
  }

  @Test
  void changePassword_replacesHash_whenCurrentPasswordMatches() {
    UUID userId = UUID.randomUUID();
    User user = new User("buyer@example.com", "old-hash", Role.BUYER);
    when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    when(passwordEncoder.matches("current-passphrase", "old-hash")).thenReturn(true);
    when(passwordEncoder.matches("different-passphrase", "old-hash")).thenReturn(false);
    when(passwordEncoder.encode("different-passphrase")).thenReturn("new-hash");

    authService.changePassword(
        userId, new ChangePasswordRequest("current-passphrase", "different-passphrase"));

    assertThat(user.getPassword()).isEqualTo("new-hash");
  }

  @Test
  void changePassword_rejectsIncorrectCurrentPassword() {
    UUID userId = UUID.randomUUID();
    User user = new User("buyer@example.com", "old-hash", Role.BUYER);
    when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    when(passwordEncoder.matches("incorrect-passphrase", "old-hash")).thenReturn(false);

    assertThatThrownBy(
            () ->
                authService.changePassword(
                    userId,
                    new ChangePasswordRequest("incorrect-passphrase", "different-passphrase")))
        .isInstanceOf(InvalidCredentialsException.class);
  }
}
