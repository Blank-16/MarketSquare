package com.marketplace.review.service;

import com.marketplace.review.dto.ReviewRequest;
import com.marketplace.review.dto.ReviewResponse;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ReviewService {

    ReviewResponse create(UUID buyerId, ReviewRequest request);

    Page<ReviewResponse> findByProduct(UUID productId, Pageable pageable);
}
