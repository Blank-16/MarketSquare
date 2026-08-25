package com.marketplace.support.entity;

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
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "support_tickets")
public class SupportTicket {

  @Id @GeneratedValue private UUID id;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(name = "order_id")
  private UUID orderId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private SupportCategory category;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private SupportStatus status = SupportStatus.OPEN;

  @Column(nullable = false, length = 160)
  private String subject;

  @Column(nullable = false, columnDefinition = "text")
  private String message;

  @Column(name = "admin_response", columnDefinition = "text")
  private String adminResponse;

  @CreationTimestamp
  @Column(name = "created_at", updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at")
  private Instant updatedAt;

  protected SupportTicket() {}

  public SupportTicket(
      UUID userId, UUID orderId, SupportCategory category, String subject, String message) {
    this.userId = userId;
    this.orderId = orderId;
    this.category = category;
    this.subject = subject.trim();
    this.message = message.trim();
  }

  public void respond(String response, SupportStatus nextStatus) {
    this.adminResponse = response.trim();
    this.status = nextStatus;
  }

  public UUID getId() {
    return id;
  }

  public UUID getUserId() {
    return userId;
  }

  public UUID getOrderId() {
    return orderId;
  }

  public SupportCategory getCategory() {
    return category;
  }

  public SupportStatus getStatus() {
    return status;
  }

  public String getSubject() {
    return subject;
  }

  public String getMessage() {
    return message;
  }

  public String getAdminResponse() {
    return adminResponse;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }
}
