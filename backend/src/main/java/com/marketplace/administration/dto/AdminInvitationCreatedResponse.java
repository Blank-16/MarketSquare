package com.marketplace.administration.dto;

public record AdminInvitationCreatedResponse(
    AdminInvitationResponse invitation, String activationToken) {}
