package com.marketplace.account.service;

import com.marketplace.account.dto.AddressRequest;
import com.marketplace.account.dto.AddressResponse;
import com.marketplace.account.entity.Address;
import com.marketplace.account.repository.AddressRepository;
import com.marketplace.common.exception.ResourceNotFoundException;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AddressService {

  private final AddressRepository addressRepository;

  public AddressService(AddressRepository addressRepository) {
    this.addressRepository = addressRepository;
  }

  @Transactional(readOnly = true)
  public List<AddressResponse> list(UUID userId) {
    return addressRepository.findByUserIdOrderByDefaultAddressDescCreatedAtDesc(userId).stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional
  public AddressResponse create(UUID userId, AddressRequest request) {
    boolean makeDefault = request.defaultAddress() || !addressRepository.existsByUserId(userId);
    if (makeDefault) {
      addressRepository.clearDefault(userId);
    }
    Address address =
        new Address(
            userId,
            request.label(),
            request.fullName(),
            request.lineOne(),
            request.lineTwo(),
            request.city(),
            request.region(),
            request.postalCode(),
            request.countryCode(),
            request.phone(),
            makeDefault);
    return toResponse(addressRepository.save(address));
  }

  @Transactional
  public AddressResponse update(UUID userId, UUID addressId, AddressRequest request) {
    Address address = requireOwned(userId, addressId);
    boolean makeDefault = request.defaultAddress() || address.isDefaultAddress();
    if (request.defaultAddress()) {
      addressRepository.clearDefault(userId);
    }
    address.update(
        request.label(),
        request.fullName(),
        request.lineOne(),
        request.lineTwo(),
        request.city(),
        request.region(),
        request.postalCode(),
        request.countryCode(),
        request.phone(),
        makeDefault);
    return toResponse(address);
  }

  @Transactional
  public void delete(UUID userId, UUID addressId) {
    Address address = requireOwned(userId, addressId);
    boolean wasDefault = address.isDefaultAddress();
    addressRepository.delete(address);
    addressRepository.flush();
    if (wasDefault) {
      addressRepository.findByUserIdOrderByDefaultAddressDescCreatedAtDesc(userId).stream()
          .findFirst()
          .ifPresent(Address::makeDefault);
    }
  }

  @Transactional(readOnly = true)
  public Address requireOwned(UUID userId, UUID addressId) {
    return addressRepository
        .findByIdAndUserId(addressId, userId)
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "ADDRESS_NOT_FOUND", "Address " + addressId + " does not exist"));
  }

  private AddressResponse toResponse(Address address) {
    return new AddressResponse(
        address.getId(),
        address.getLabel(),
        address.getFullName(),
        address.getLineOne(),
        address.getLineTwo(),
        address.getCity(),
        address.getRegion(),
        address.getPostalCode(),
        address.getCountryCode(),
        address.getPhone(),
        address.isDefaultAddress());
  }
}
