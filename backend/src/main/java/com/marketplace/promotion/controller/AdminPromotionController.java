package com.marketplace.promotion.controller;

import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.promotion.dto.PromotionRequest;
import com.marketplace.promotion.dto.PromotionResponse;
import com.marketplace.promotion.entity.Promotion;
import com.marketplace.promotion.repository.PromotionRepository;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/promotions")
public class AdminPromotionController {

  private final PromotionRepository repository;

  public AdminPromotionController(PromotionRepository repository) {
    this.repository = repository;
  }

  @GetMapping
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).PROMOTIONS_READ.authority())")
  public List<PromotionResponse> list() {
    return repository.findAll().stream().map(this::toResponse).toList();
  }

  @PostMapping
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).PROMOTIONS_MANAGE.authority())")
  @ResponseStatus(HttpStatus.CREATED)
  public PromotionResponse create(@Valid @RequestBody PromotionRequest request) {
    validate(request);
    ensureCodeAvailable(request.code(), null);
    Promotion promotion =
        new Promotion(
            request.code(),
            request.name(),
            request.type(),
            request.value(),
            request.minimumSubtotal(),
            request.startsAt(),
            request.endsAt(),
            request.active());
    return toResponse(save(promotion));
  }

  @PutMapping("/{id}")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).PROMOTIONS_MANAGE.authority())")
  public PromotionResponse update(
      @PathVariable UUID id, @Valid @RequestBody PromotionRequest request) {
    validate(request);
    Promotion promotion = requirePromotion(id);
    ensureCodeAvailable(request.code(), id);
    promotion.update(
        request.code(),
        request.name(),
        request.type(),
        request.value(),
        request.minimumSubtotal(),
        request.startsAt(),
        request.endsAt(),
        request.active());
    return toResponse(save(promotion));
  }

  @DeleteMapping("/{id}")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).PROMOTIONS_MANAGE.authority())")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable UUID id) {
    repository.delete(requirePromotion(id));
  }

  private Promotion requirePromotion(UUID id) {
    return repository
        .findById(id)
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "PROMOTION_NOT_FOUND", "Promotion " + id + " does not exist"));
  }

  private void ensureCodeAvailable(String code, UUID currentPromotionId) {
    repository
        .findByCodeIgnoreCase(code)
        .filter(existing -> !existing.getId().equals(currentPromotionId))
        .ifPresent(
            existing -> {
              throw new ConflictException(
                  "COUPON_EXISTS", "A promotion with this code already exists");
            });
  }

  private Promotion save(Promotion promotion) {
    try {
      return repository.saveAndFlush(promotion);
    } catch (DataIntegrityViolationException ex) {
      throw new ConflictException("COUPON_EXISTS", "A promotion with this code already exists");
    }
  }

  private void validate(PromotionRequest request) {
    if (!request.endsAt().isAfter(request.startsAt())) {
      throw new ConflictException(
          "INVALID_PROMOTION_WINDOW", "Promotion end time must be after its start time");
    }
    if (request.type() == com.marketplace.promotion.entity.PromotionType.PERCENT
        && request.value().compareTo(java.math.BigDecimal.valueOf(100)) > 0) {
      throw new ConflictException(
          "INVALID_PROMOTION_VALUE", "Percentage discounts cannot exceed 100%");
    }
  }

  private PromotionResponse toResponse(Promotion promotion) {
    return new PromotionResponse(
        promotion.getId(),
        promotion.getCode(),
        promotion.getName(),
        promotion.getType(),
        promotion.getValue(),
        promotion.getMinimumSubtotal(),
        promotion.getStartsAt(),
        promotion.getEndsAt(),
        promotion.isActive());
  }
}
