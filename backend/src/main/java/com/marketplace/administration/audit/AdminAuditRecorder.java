package com.marketplace.administration.audit;

import org.springframework.stereotype.Component;

@Component
public class AdminAuditRecorder {

  private final AdminAuditEventRepository repository;

  public AdminAuditRecorder(AdminAuditEventRepository repository) {
    this.repository = repository;
  }

  public void record(
      AdminActionContext context,
      AdminAuditAction action,
      String targetType,
      String targetId,
      String previousState,
      String newState) {
    repository.save(
        new AdminAuditEvent(
            context.actorUserId(),
            action,
            targetType,
            targetId,
            context.reason(),
            previousState,
            newState,
            context.metadata()));
  }
}
