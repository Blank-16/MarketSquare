package com.marketplace.common.outbox;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.ReturnedMessage;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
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

  private final OutboxEventRepository repository;
  private final RabbitTemplate rabbitTemplate;
  private final ObjectMapper objectMapper;

  public OutboxRelay(
      OutboxEventRepository repository, RabbitTemplate rabbitTemplate, ObjectMapper objectMapper) {
    this.repository = repository;
    this.rabbitTemplate = rabbitTemplate;
    this.objectMapper = objectMapper;
  }

  @Scheduled(fixedDelayString = "${marketplace.outbox.relay-delay-ms:500}")
  @Transactional
  public void relay() {
    for (OutboxEvent event : repository.lockPendingBatch()) {
      try {
        Class<?> eventClass = Class.forName(event.getEventType());
        Object payload = objectMapper.readValue(event.getPayload(), eventClass);
        publishAndAwaitConfirmation(event, payload);
        event.markPublished();
      } catch (InterruptedException ex) {
        Thread.currentThread().interrupt();
        recordFailure(event, ex);
        return;
      } catch (ReflectiveOperationException
          | java.io.IOException
          | ExecutionException
          | TimeoutException
          | RuntimeException ex) {
        recordFailure(event, ex);
      }
    }
  }

  private void publishAndAwaitConfirmation(OutboxEvent event, Object payload)
      throws InterruptedException, ExecutionException, TimeoutException {
    CorrelationData correlation = new CorrelationData(event.getId().toString());
    rabbitTemplate.convertAndSend(event.getExchange(), event.getRoutingKey(), payload, correlation);
    CorrelationData.Confirm confirm = correlation.getFuture().get(5, TimeUnit.SECONDS);
    if (!confirm.isAck()) {
      throw new AmqpException("Broker rejected outbox event: " + confirm.getReason());
    }
    ReturnedMessage returned = correlation.getReturned();
    if (returned != null) {
      throw new AmqpException("Outbox event was unroutable: " + returned.getReplyText());
    }
  }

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
