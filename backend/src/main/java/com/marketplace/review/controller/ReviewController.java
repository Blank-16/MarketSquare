package com.marketplace.review.controller;

import com.marketplace.review.dto.ReviewRequest;
import com.marketplace.review.dto.ReviewResponse;
import com.marketplace.review.service.ReviewService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reviews")
public class ReviewController {

  private final ReviewService reviewService;

  public ReviewController(ReviewService reviewService) {
    this.reviewService = reviewService;
  }

  @PostMapping
  public ReviewResponse create(
      @AuthenticationPrincipal UUID buyerId, @Valid @RequestBody ReviewRequest request) {
    return reviewService.create(buyerId, request);
  }

  @GetMapping
  public Page<ReviewResponse> findByProduct(
      @RequestParam UUID productId,
      @PageableDefault(
              size = 20,
              sort = {"createdAt", "id"},
              direction = Sort.Direction.DESC)
          Pageable pageable) {
    return reviewService.findByProduct(productId, pageable);
  }
}
