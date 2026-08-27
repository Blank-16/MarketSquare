package com.marketplace.administration.audit;

import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.Repository;

public interface AdminAuditEventRepository extends Repository<AdminAuditEvent, UUID> {

  AdminAuditEvent save(AdminAuditEvent event);

  Page<AdminAuditEvent> findAll(Pageable pageable);
}
