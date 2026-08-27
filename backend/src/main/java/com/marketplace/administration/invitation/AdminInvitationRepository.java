package com.marketplace.administration.invitation;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AdminInvitationRepository extends JpaRepository<AdminInvitation, UUID> {

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select invitation from AdminInvitation invitation "
          + "where lower(invitation.email) = lower(:email) "
          + "and invitation.acceptedAt is null and invitation.revokedAt is null")
  Optional<AdminInvitation> findUnresolvedByEmailForUpdate(@Param("email") String email);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select invitation from AdminInvitation invitation where invitation.tokenHash = :tokenHash")
  Optional<AdminInvitation> findByTokenHashForUpdate(@Param("tokenHash") String tokenHash);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select invitation from AdminInvitation invitation where invitation.id = :id")
  Optional<AdminInvitation> findByIdForUpdate(@Param("id") UUID id);

  Page<AdminInvitation> findAll(Pageable pageable);
}
