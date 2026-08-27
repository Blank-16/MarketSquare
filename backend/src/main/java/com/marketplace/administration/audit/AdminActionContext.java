package com.marketplace.administration.audit;

import java.util.UUID;

public record AdminActionContext(UUID actorUserId, String reason, AdminRequestMetadata metadata) {}
