package com.marketplace.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.marketplace.auth.dto.LoginRequest;
import com.marketplace.auth.dto.RegisterRequest;
import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.service.AuthServiceImpl;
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

    private AuthServiceImpl authService;

    @BeforeEach
    void setUp() {
        authService = new AuthServiceImpl(userRepository, passwordEncoder, jwtService);
    }

    @Test
    void register_throwsWhenEmailAlreadyExists() {
        when(userRepository.existsByEmail("seller@example.com")).thenReturn(true);

        RegisterRequest request = new RegisterRequest("seller@example.com", "password123", Role.SELLER);

        assertThatThrownBy(() -> authService.register(request)).isInstanceOf(EmailAlreadyRegisteredException.class);
    }

    @Test
    void register_rejectsSelfServiceAdminRegistration() {
        RegisterRequest request = new RegisterRequest("attacker@example.com", "password123", Role.ADMIN);

        assertThatThrownBy(() -> authService.register(request)).isInstanceOf(InvalidRegistrationException.class);

        verifyNoInteractions(userRepository);
    }

    @Test
    void login_throwsInvalidCredentials_whenPasswordDoesNotMatch() {
        User user = new User("buyer@example.com", "hashed", Role.BUYER);
        when(userRepository.findByEmail("buyer@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong-password", "hashed")).thenReturn(false);

        LoginRequest request = new LoginRequest("buyer@example.com", "wrong-password");

        assertThatThrownBy(() -> authService.login(request)).isInstanceOf(InvalidCredentialsException.class);
    }

    @Test
    void login_returnsAccessToken_whenCredentialsAreValid() {
        User user = new User("buyer@example.com", "hashed", Role.BUYER);
        when(userRepository.findByEmail("buyer@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("correct-password", "hashed")).thenReturn(true);
        when(jwtService.generateAccessToken(any(), any())).thenReturn("signed-jwt");

        var response = authService.login(new LoginRequest("buyer@example.com", "correct-password"));

        assertThat(response.accessToken()).isEqualTo("signed-jwt");
        assertThat(response.role()).isEqualTo("BUYER");
    }
}
