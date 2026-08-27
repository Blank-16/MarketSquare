package com.marketplace.administration.service;

import com.marketplace.administration.audit.AdminAuditEvent;
import com.marketplace.administration.audit.AdminAuditEventRepository;
import com.marketplace.administration.dto.AdminAuditResponse;
import com.marketplace.common.web.PageableSupport;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminAuditQueryService {

  private final AdminAuditEventRepository repository;

  public AdminAuditQueryService(AdminAuditEventRepository repository) {
    this.repository = repository;
  }

  @Transactional(readOnly = true)
  public Page<AdminAuditResponse> findAll(Pageable pageable) {
    Pageable safePageable =
        PageableSupport.restrictedSort(
            pageable,
            Set.of("occurredAt", "action", "targetType"),
            Sort.by(Sort.Direction.DESC, "occurredAt"));
    return repository.findAll(safePageable).map(this::toResponse);
  }

  private AdminAuditResponse toResponse(AdminAuditEvent event) {
    return new AdminAuditResponse(
        event.getId(),
        event.getActorUserId(),
        event.getAction(),
        event.getTargetType(),
        event.getTargetId(),
        event.getReason(),
        event.getPreviousState(),
        event.getNewState(),
        event.getCorrelationId(),
        event.getSourceIp(),
        event.getUserAgent(),
        event.getOccurredAt());
  }
}
