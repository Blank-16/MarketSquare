package com.marketplace.administration.audit;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Immutable;

@Entity
@Immutable
@Table(name = "admin_audit_events")
public class AdminAuditEvent {

  @Id @GeneratedValue private UUID id;

  @Column(name = "actor_user_id", nullable = false)
  private UUID actorUserId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 80)
  private AdminAuditAction action;

  @Column(name = "target_type", nullable = false, length = 80)
  private String targetType;

  @Column(name = "target_id", nullable = false, length = 120)
  private String targetId;

  @Column(nullable = false, length = 500)
  private String reason;

  @Column(name = "previous_state", length = 80)
  private String previousState;

  @Column(name = "new_state", length = 80)
  private String newState;

  @Column(name = "correlation_id", nullable = false, length = 64)
  private String correlationId;

  @Column(name = "source_ip", nullable = false, length = 64)
  private String sourceIp;

  @Column(name = "user_agent", nullable = false, length = 512)
  private String userAgent;

  @CreationTimestamp
  @Column(name = "occurred_at", nullable = false, updatable = false)
  private Instant occurredAt;

  protected AdminAuditEvent() {}

  public AdminAuditEvent(
      UUID actorUserId,
      AdminAuditAction action,
      String targetType,
      String targetId,
      String reason,
      String previousState,
      String newState,
      AdminRequestMetadata metadata) {
    this.actorUserId = actorUserId;
    this.action = action;
    this.targetType = targetType;
    this.targetId = targetId;
    this.reason = reason;
    this.previousState = previousState;
    this.newState = newState;
    this.correlationId = metadata.correlationId();
    this.sourceIp = metadata.sourceIp();
    this.userAgent = metadata.userAgent();
  }

  public UUID getId() {
    return id;
  }

  public UUID getActorUserId() {
    return actorUserId;
  }

  public AdminAuditAction getAction() {
    return action;
  }

  public String getTargetType() {
    return targetType;
  }

  public String getTargetId() {
    return targetId;
  }

  public String getReason() {
    return reason;
  }

  public String getPreviousState() {
    return previousState;
  }

  public String getNewState() {
    return newState;
  }

  public String getCorrelationId() {
    return correlationId;
  }

  public String getSourceIp() {
    return sourceIp;
  }

  public String getUserAgent() {
    return userAgent;
  }

  public Instant getOccurredAt() {
    return occurredAt;
  }
}
