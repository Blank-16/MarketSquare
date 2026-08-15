package com.marketplace.catalog.dto;

import java.util.UUID;

public record CategoryResponse(UUID id, String name, String slug, UUID parentId) {}
