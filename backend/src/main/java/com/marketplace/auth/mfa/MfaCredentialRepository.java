package com.marketplace.auth.mfa;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MfaCredentialRepository extends JpaRepository<MfaCredential, UUID> {

  boolean existsByUserIdAndStatus(UUID userId, MfaCredentialState status);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select credential from MfaCredential credential where credential.userId = :userId")
  Optional<MfaCredential> findByUserIdForUpdate(@Param("userId") UUID userId);
}
