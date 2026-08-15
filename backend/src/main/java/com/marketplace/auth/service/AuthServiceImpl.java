package com.marketplace.auth.service;

import com.marketplace.auth.dto.AuthResponse;
import com.marketplace.auth.dto.LoginRequest;
import com.marketplace.auth.dto.RegisterRequest;
import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.common.exception.EmailAlreadyRegisteredException;
import com.marketplace.common.exception.InvalidCredentialsException;
import com.marketplace.common.exception.InvalidRegistrationException;
import com.marketplace.common.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthServiceImpl(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Override
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        // This was a real, severe bug: RegisterRequest.role was passed straight through with no
        // restriction, so any anonymous caller could POST {"role": "ADMIN"} to this public,
        // unauthenticated endpoint and receive a fully-privileged admin JWT — able to approve or
        // suspend any seller and mark any order delivered. Self-service signup only ever grants
        // BUYER or SELLER; an ADMIN account has to be provisioned out of band (direct DB seed or
        // promoted by an existing admin), never handed out to whoever asks for one.
        if (request.role() == Role.ADMIN) {
            throw new InvalidRegistrationException("Admin accounts cannot be created through self-service registration");
        }
        if (userRepository.existsByEmail(request.email())) {
            throw new EmailAlreadyRegisteredException(request.email());
        }
        User user = new User(request.email(), passwordEncoder.encode(request.password()), request.role());
        userRepository.save(user);
        return buildAuthResponse(user);
    }

    @Override
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(InvalidCredentialsException::new);
        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new InvalidCredentialsException();
        }
        return buildAuthResponse(user);
    }

    @Override
    public AuthResponse refresh(String refreshToken) {
        jwtService.requireTokenType(refreshToken, true);
        User user = userRepository.findById(jwtService.extractUserId(refreshToken))
                .orElseThrow(InvalidCredentialsException::new);
        return buildAuthResponse(user);
    }

    private AuthResponse buildAuthResponse(User user) {
        String accessToken = jwtService.generateAccessToken(user.getId(), user.getRole().name());
        return new AuthResponse(user.getId(), user.getUsername(), user.getRole().name(), accessToken);
    }
}
