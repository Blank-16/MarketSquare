package com.marketplace.seller.service;

import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.web.PageableSupport;
import com.marketplace.seller.dto.SellerRegistrationRequest;
import com.marketplace.seller.dto.SellerResponse;
import com.marketplace.seller.entity.Seller;
import com.marketplace.seller.entity.SellerStatus;
import com.marketplace.seller.repository.SellerRepository;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SellerServiceImpl implements SellerService {

  private final SellerRepository sellerRepository;

  public SellerServiceImpl(SellerRepository sellerRepository) {
    this.sellerRepository = sellerRepository;
  }

  @Override
  @Transactional
  public SellerResponse register(UUID userId, SellerRegistrationRequest request) {
    if (sellerRepository.existsByUserId(userId)) {
      throw new ConflictException(
          "SELLER_ALREADY_REGISTERED", "A seller profile already exists for this account");
    }
    Seller seller = new Seller(userId, request.storeName());
    try {
      sellerRepository.saveAndFlush(seller);
    } catch (DataIntegrityViolationException ex) {
      throw new ConflictException(
          "SELLER_ALREADY_REGISTERED", "A seller profile already exists for this account");
    }
    return toResponse(seller);
  }

  @Override
  @Transactional(readOnly = true)
  public SellerResponse getByUserId(UUID userId) {
    return toResponse(findByUserId(userId));
  }

  @Override
  @Transactional(readOnly = true)
  public SellerResponse getById(UUID sellerId) {
    Seller seller = findById(sellerId);
    if (seller.getStatus() != SellerStatus.APPROVED) {
      throw new ResourceNotFoundException(
          "SELLER_NOT_FOUND", "Seller " + sellerId + " does not exist");
    }
    return toResponse(seller);
  }

  @Override
  @Transactional(readOnly = true)
  public Page<SellerResponse> findApproved(Pageable pageable) {
    Pageable safePageable =
        PageableSupport.restrictedSort(
            pageable,
            java.util.Set.of("storeName", "averageRating", "totalOrders", "createdAt"),
            Sort.by(Sort.Direction.DESC, "averageRating"));
    return sellerRepository.findByStatus(SellerStatus.APPROVED, safePageable).map(this::toResponse);
  }

  @Override
  @Transactional(readOnly = true)
  public Page<SellerResponse> findAll(Pageable pageable) {
    return sellerRepository
        .findAll(
            PageableSupport.restrictedSort(
                pageable,
                java.util.Set.of(
                    "storeName", "averageRating", "totalOrders", "createdAt", "status"),
                Sort.by(Sort.Direction.DESC, "createdAt")))
        .map(this::toResponse);
  }

  @Override
  @Transactional
  public void approve(UUID sellerId) {
    findById(sellerId).approve();
  }

  @Override
  @Transactional
  public void suspend(UUID sellerId) {
    findById(sellerId).suspend();
  }

  private Seller findByUserId(UUID userId) {
    return sellerRepository
        .findByUserId(userId)
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "SELLER_NOT_FOUND", "No seller profile for this account"));
  }

  private Seller findById(UUID sellerId) {
    return sellerRepository
        .findById(sellerId)
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "SELLER_NOT_FOUND", "Seller " + sellerId + " does not exist"));
  }

  private SellerResponse toResponse(Seller seller) {
    return new SellerResponse(
        seller.getId(),
        seller.getStoreName(),
        seller.getStatus().name(),
        seller.getAverageRating(),
        seller.getTotalOrders());
  }
}
