package com.marketplace.fraud.service;

import com.marketplace.fraud.entity.FraudReview;
import com.marketplace.fraud.entity.FraudReviewSignal;
import com.marketplace.fraud.policy.FraudAssessment;
import com.marketplace.fraud.policy.FraudRiskContextFactory;
import com.marketplace.fraud.policy.FraudRiskPolicy;
import com.marketplace.fraud.repository.FraudReviewRepository;
import com.marketplace.fraud.repository.FraudReviewSignalRepository;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FraudAssessmentService {

  private final FraudRiskContextFactory contextFactory;
  private final FraudRiskPolicy riskPolicy;
  private final FraudReviewRepository reviewRepository;
  private final FraudReviewSignalRepository signalRepository;

  public FraudAssessmentService(
      FraudRiskContextFactory contextFactory,
      FraudRiskPolicy riskPolicy,
      FraudReviewRepository reviewRepository,
      FraudReviewSignalRepository signalRepository) {
    this.contextFactory = contextFactory;
    this.riskPolicy = riskPolicy;
    this.reviewRepository = reviewRepository;
    this.signalRepository = signalRepository;
  }

  @Transactional
  public boolean assessCapturedOrder(Order order) {
    if (order.getStatus() != OrderStatus.CONFIRMED) {
      throw new IllegalStateException("Only a captured order can be assessed for review");
    }
    if (reviewRepository.existsByOrderId(order.getId())) {
      return order.isFulfillmentOnHold();
    }
    FraudAssessment assessment = riskPolicy.assess(contextFactory.create(order));
    if (!assessment.requiresReview()) {
      return false;
    }

    FraudReview review =
        reviewRepository.saveAndFlush(
            new FraudReview(order.getId(), assessment.policyVersion(), assessment.score()));
    signalRepository.saveAll(
        assessment.signals().stream()
            .map(signal -> new FraudReviewSignal(review.getId(), signal))
            .toList());
    order.placeFulfillmentHold();
    return true;
  }
}
