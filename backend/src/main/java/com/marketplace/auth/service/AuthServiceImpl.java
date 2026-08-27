package com.marketplace.auth.service;

import com.marketplace.auth.dto.AuthResponse;
import com.marketplace.auth.dto.ChangePasswordRequest;
import com.marketplace.auth.dto.LoginRequest;
import com.marketplace.auth.dto.RegisterRequest;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.security.StaffPermission;
import com.marketplace.common.exception.EmailAlreadyRegisteredException;
import com.marketplace.common.exception.InvalidCredentialsException;
import com.marketplace.common.exception.InvalidRegistrationException;
import com.marketplace.common.security.JwtService;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthServiceImpl implements AuthService {

  private final UserRepository userRepository;
  private final PasswordEncoder passwordEncoder;
  private final JwtService jwtService;
  private final String dummyPasswordHash;

  public AuthServiceImpl(
      UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
    this.userRepository = userRepository;
    this.passwordEncoder = passwordEncoder;
    this.jwtService = jwtService;
    this.dummyPasswordHash = passwordEncoder.encode(UUID.randomUUID().toString());
  }

  @Override
  @Transactional
  public AuthResponse register(RegisterRequest request) {
    if (!request.role().isSelfServiceRegistrationAllowed()) {
      throw new InvalidRegistrationException(
          "Staff accounts cannot be created through self-service registration");
    }
    String email = normalizeEmail(request.email());
    if (userRepository.existsByEmailIgnoreCase(email)) {
      throw new EmailAlreadyRegisteredException(email);
    }
    User user = new User(email, passwordEncoder.encode(request.password()), request.role());
    try {
      userRepository.saveAndFlush(user);
    } catch (DataIntegrityViolationException ex) {
      throw new EmailAlreadyRegisteredException(email);
    }
    return buildAuthResponse(user);
  }

  @Override
  public AuthResponse login(LoginRequest request) {
    Optional<User> candidate =
        userRepository.findByEmailIgnoreCase(normalizeEmail(request.email()));
    String passwordHash = candidate.map(User::getPassword).orElse(dummyPasswordHash);
    if (!passwordEncoder.matches(request.password(), passwordHash)
        || candidate.isEmpty()
        || !candidate.orElseThrow().isEnabled()) {
      throw new InvalidCredentialsException();
    }
    User user = candidate.orElseThrow();
    return buildAuthResponse(user);
  }

  @Override
  public AuthResponse refresh(String refreshToken) {
    jwtService.requireTokenType(refreshToken, true);
    User user =
        userRepository
            .findById(jwtService.extractUserId(refreshToken))
            .orElseThrow(InvalidCredentialsException::new);
    if (!user.isEnabled()) {
      throw new InvalidCredentialsException();
    }
    return buildAuthResponse(user);
  }

  @Override
  @Transactional
  public void changePassword(UUID userId, ChangePasswordRequest request) {
    User user = userRepository.findById(userId).orElseThrow(InvalidCredentialsException::new);
    if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
      throw new InvalidCredentialsException();
    }
    if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
      throw new InvalidRegistrationException(
          "New password must be different from the current password");
    }
    user.changePassword(passwordEncoder.encode(request.newPassword()));
  }

  private AuthResponse buildAuthResponse(User user) {
    var permissions =
        user.getRole().permissions().stream().map(StaffPermission::authority).sorted().toList();
    String accessToken =
        jwtService.generateAccessToken(
            user.getId(), user.getRole().name(), permissions, user.getAuthVersion());
    return new AuthResponse(
        user.getId(), user.getUsername(), user.getRole().name(), permissions, accessToken);
  }

  private String normalizeEmail(String email) {
    return email.trim().toLowerCase(Locale.ROOT);
  }
}
