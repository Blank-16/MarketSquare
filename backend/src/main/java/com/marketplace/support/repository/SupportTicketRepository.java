package com.marketplace.support.repository;

import com.marketplace.support.entity.SupportTicket;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, UUID> {

  Page<SupportTicket> findByUserId(UUID userId, Pageable pageable);
}
