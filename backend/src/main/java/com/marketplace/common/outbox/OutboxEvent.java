package com.marketplace.common.outbox;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(name = "outbox_events")
public class OutboxEvent {

  @Id @GeneratedValue private UUID id;

  @Column(nullable = false, length = 120)
  private String exchange;

  @Column(name = "routing_key", nullable = false, length = 160)
  private String routingKey;

  @Column(name = "event_type", nullable = false, length = 255)
  private String eventType;

  @Column(nullable = false, columnDefinition = "text")
  private String payload;

  @Column(nullable = false)
  private int attempts;

  @Column(name = "processed_at")
  private Instant processedAt;

  @Column(name = "next_attempt_at", nullable = false)
  private Instant nextAttemptAt;

  @Column(name = "dead_lettered_at")
  private Instant deadLetteredAt;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Version private long version;

  protected OutboxEvent() {}

  public OutboxEvent(String exchange, String routingKey, String eventType, String payload) {
    this.exchange = exchange;
    this.routingKey = routingKey;
    this.eventType = eventType;
    this.payload = payload;
    this.nextAttemptAt = Instant.now();
  }

  public void markPublished() {
    attempts++;
    processedAt = Instant.now();
  }

  public void recordFailure() {
    attempts++;
    if (attempts >= 10) {
      deadLetteredAt = Instant.now();
      return;
    }
    long backoffSeconds = Math.min(300, 1L << attempts);
    nextAttemptAt = Instant.now().plusSeconds(backoffSeconds);
  }

  public UUID getId() {
    return id;
  }

  public String getExchange() {
    return exchange;
  }

  public String getRoutingKey() {
    return routingKey;
  }

  public String getEventType() {
    return eventType;
  }

  public String getPayload() {
    return payload;
  }

  public int getAttempts() {
    return attempts;
  }

  public boolean isDeadLettered() {
    return deadLetteredAt != null;
  }
}
