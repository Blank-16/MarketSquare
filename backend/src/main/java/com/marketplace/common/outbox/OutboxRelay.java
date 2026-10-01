package com.marketplace.common.outbox;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.ReturnedMessage;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(
    name = "marketplace.outbox.enabled",
    havingValue = "true",
    matchIfMissing = true)
public class OutboxRelay {

  private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);

  private static final long CONFIRM_BUDGET_NANOS = TimeUnit.SECONDS.toNanos(10);

  private final OutboxEventRepository repository;
  private final RabbitTemplate rabbitTemplate;
  private final ObjectMapper objectMapper;
  private final int batchSize;

  public OutboxRelay(
      OutboxEventRepository repository,
      RabbitTemplate rabbitTemplate,
      ObjectMapper objectMapper,
      @Value("${marketplace.outbox.batch-size:200}") int batchSize) {
    this.repository = repository;
    this.rabbitTemplate = rabbitTemplate;
    this.objectMapper = objectMapper;
    this.batchSize = batchSize;
  }

  /**
   * Publishes the whole batch before waiting for broker confirms, so a batch costs one broker round
   * trip instead of one per event. The row locks held for the batch keep other instances from
   * relaying the same events; duplicates after a crash are possible and consumers are idempotent.
   */
  @Scheduled(fixedDelayString = "${marketplace.outbox.relay-delay-ms:200}")
  @Transactional
  public void relay() {
    List<OutboxEvent> batch = repository.lockPendingBatch(batchSize);
    if (batch.isEmpty()) {
      return;
    }
    List<PendingConfirm> pending = new ArrayList<>(batch.size());
    for (OutboxEvent event : batch) {
      try {
        Class<?> eventClass = Class.forName(event.getEventType());
        Object payload = objectMapper.readValue(event.getPayload(), eventClass);
        CorrelationData correlation = new CorrelationData(event.getId().toString());
        rabbitTemplate.convertAndSend(
            event.getExchange(), event.getRoutingKey(), payload, correlation);
        pending.add(new PendingConfirm(event, correlation));
      } catch (ReflectiveOperationException | java.io.IOException | RuntimeException ex) {
        recordFailure(event, ex);
      }
    }
    long deadline = System.nanoTime() + CONFIRM_BUDGET_NANOS;
    for (PendingConfirm confirm : pending) {
      try {
        awaitConfirmation(confirm.correlation(), deadline);
        confirm.event().markPublished();
      } catch (InterruptedException ex) {
        Thread.currentThread().interrupt();
        recordFailure(confirm.event(), ex);
        return;
      } catch (ExecutionException | TimeoutException | RuntimeException ex) {
        recordFailure(confirm.event(), ex);
      }
    }
  }

  private void awaitConfirmation(CorrelationData correlation, long deadlineNanos)
      throws InterruptedException, ExecutionException, TimeoutException {
    long remaining = Math.max(deadlineNanos - System.nanoTime(), 1L);
    CorrelationData.Confirm confirm = correlation.getFuture().get(remaining, TimeUnit.NANOSECONDS);
    if (!confirm.isAck()) {
      throw new AmqpException("Broker rejected outbox event: " + confirm.getReason());
    }
    ReturnedMessage returned = correlation.getReturned();
    if (returned != null) {
      throw new AmqpException("Outbox event was unroutable: " + returned.getReplyText());
    }
  }

  private record PendingConfirm(OutboxEvent event, CorrelationData correlation) {}

  private void recordFailure(OutboxEvent event, Exception ex) {
    event.recordFailure();
    if (event.isDeadLettered()) {
      log.error(
          "dead-lettered outbox event {} after {} attempts",
          event.getId(),
          event.getAttempts(),
          ex);
    } else {
      log.warn("failed to relay outbox event {}; retry scheduled", event.getId(), ex);
    }
  }
}
