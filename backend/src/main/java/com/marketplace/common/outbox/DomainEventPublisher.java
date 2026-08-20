package com.marketplace.common.outbox;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

@Component
public class DomainEventPublisher {

  private final OutboxEventRepository repository;
  private final ObjectMapper objectMapper;

  public DomainEventPublisher(OutboxEventRepository repository, ObjectMapper objectMapper) {
    this.repository = repository;
    this.objectMapper = objectMapper;
  }

  public void publish(String exchange, String routingKey, Object event) {
    try {
      repository.save(
          new OutboxEvent(
              exchange,
              routingKey,
              event.getClass().getName(),
              objectMapper.writeValueAsString(event)));
    } catch (JsonProcessingException ex) {
      throw new IllegalStateException("Domain event could not be serialized", ex);
    }
  }
}
