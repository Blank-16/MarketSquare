package com.marketplace.auth.mfa;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MfaRecoveryCodeRepository extends JpaRepository<MfaRecoveryCode, UUID> {

  void deleteAllByUserId(UUID userId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      """
      select code from MfaRecoveryCode code
      where code.userId = :userId and code.codeHash = :codeHash and code.usedAt is null
      """)
  Optional<MfaRecoveryCode> findUnusedForUpdate(
      @Param("userId") UUID userId, @Param("codeHash") String codeHash);
}
