package com.marketplace.administration.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AdministratorActionRequest(@NotBlank @Size(max = 500) String reason) {}
