package com.marketplace.account.dto;

import java.util.UUID;

public record AddressResponse(
    UUID id,
    String label,
    String fullName,
    String lineOne,
    String lineTwo,
    String city,
    String region,
    String postalCode,
    String countryCode,
    String phone,
    boolean defaultAddress) {}
