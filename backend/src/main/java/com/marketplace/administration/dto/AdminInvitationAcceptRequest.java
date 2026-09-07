package com.marketplace.administration.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record AdminInvitationAcceptRequest(
    @NotBlank @Size(min = 40, max = 128) String token,
    @NotBlank
    @Size(min = 6, max = 16, message = "Password must be between 6 and 16 characters")
    @Pattern(regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^a-zA-Z0-9]).{6,16}$", 
             message = "Password must contain at least one lowercase, one uppercase, one number, and one symbol")
    String password) {}
