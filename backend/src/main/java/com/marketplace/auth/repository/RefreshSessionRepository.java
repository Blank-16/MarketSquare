package com.marketplace.auth.repository;

import com.marketplace.auth.entity.RefreshSession;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RefreshSessionRepository extends JpaRepository<RefreshSession, UUID> {

  long deleteByExpiresAtBefore(Instant threshold);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select session from RefreshSession session where session.id = :id")
  Optional<RefreshSession> findForRotation(@Param("id") UUID id);

  @Modifying
  @Query(
      "update RefreshSession session set session.revokedAt = :revokedAt "
          + "where session.familyId = :familyId and session.revokedAt is null")
  int revokeFamily(@Param("familyId") UUID familyId, @Param("revokedAt") Instant revokedAt);

  @Modifying
  @Query(
      "update RefreshSession session set session.revokedAt = :revokedAt "
          + "where session.userId = :userId and session.revokedAt is null")
  int revokeAllByUserId(@Param("userId") UUID userId, @Param("revokedAt") Instant revokedAt);
}
