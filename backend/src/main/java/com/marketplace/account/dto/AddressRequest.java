package com.marketplace.account.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record AddressRequest(
    @NotBlank @Size(max = 40) String label,
    @NotBlank @Size(max = 160) String fullName,
    @NotBlank @Size(max = 240) String lineOne,
    @Size(max = 240) String lineTwo,
    @NotBlank @Size(max = 120) String city,
    @NotBlank @Size(max = 120) String region,
    @NotBlank @Size(max = 32) String postalCode,
    @NotBlank @Pattern(regexp = "[A-Za-z]{2}") String countryCode,
    @NotBlank @Pattern(regexp = "[+0-9() .-]{7,32}") String phone,
    boolean defaultAddress) {}
