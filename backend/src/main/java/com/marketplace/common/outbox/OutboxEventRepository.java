package com.marketplace.common.outbox;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OutboxEventRepository extends JpaRepository<OutboxEvent, UUID> {

  @Query(
      value =
          "select * from outbox_events "
              + "where processed_at is null and dead_lettered_at is null and next_attempt_at <= now() "
              + "order by created_at asc limit 50 for update skip locked",
      nativeQuery = true)
  List<OutboxEvent> lockPendingBatch();
}
