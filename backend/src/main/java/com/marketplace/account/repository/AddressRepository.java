package com.marketplace.account.repository;

import com.marketplace.account.entity.Address;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AddressRepository extends JpaRepository<Address, UUID> {

  List<Address> findByUserIdOrderByDefaultAddressDescCreatedAtDesc(UUID userId);

  Optional<Address> findByIdAndUserId(UUID id, UUID userId);

  boolean existsByUserId(UUID userId);

  @Modifying
  @Query(
      "update Address a set a.defaultAddress = false where a.userId = :userId and a.defaultAddress = true")
  void clearDefault(@Param("userId") UUID userId);
}
