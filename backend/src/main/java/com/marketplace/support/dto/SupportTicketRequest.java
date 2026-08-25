package com.marketplace.support.dto;

import com.marketplace.support.entity.SupportCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record SupportTicketRequest(
    @NotNull SupportCategory category,
    UUID orderId,
    @NotBlank @Size(max = 160) String subject,
    @NotBlank @Size(max = 5_000) String message) {}
