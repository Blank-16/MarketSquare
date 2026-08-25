package com.marketplace.support.dto;

import com.marketplace.support.entity.SupportStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SupportTicketReplyRequest(
    @NotBlank @Size(max = 5_000) String response, @NotNull SupportStatus status) {}
