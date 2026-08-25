package com.marketplace.seller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.seller.entity.Seller;
import com.marketplace.seller.entity.SellerStatus;
import com.marketplace.seller.repository.SellerRepository;
import com.marketplace.seller.service.SellerServiceImpl;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

@ExtendWith(MockitoExtension.class)
class SellerServiceImplTest {

  @Mock private SellerRepository sellerRepository;

  private SellerServiceImpl sellerService;

  @BeforeEach
  void setUp() {
    sellerService = new SellerServiceImpl(sellerRepository);
  }

  @Test
  void getById_hidesSellerThatIsNotApproved() {
    UUID sellerId = UUID.randomUUID();
    when(sellerRepository.findById(sellerId))
        .thenReturn(Optional.of(new Seller(UUID.randomUUID(), "Pending Store")));

    assertThatThrownBy(() -> sellerService.getById(sellerId))
        .isInstanceOf(ResourceNotFoundException.class);
  }

  @Test
  void findApproved_returnsOnlyApprovedRepositoryPage() {
    Seller approved = new Seller(UUID.randomUUID(), "Approved Store");
    approved.approve();
    when(sellerRepository.findByStatus(any(SellerStatus.class), any()))
        .thenReturn(new PageImpl<>(List.of(approved)));

    var result = sellerService.findApproved(PageRequest.of(0, 20));

    assertThat(result.getContent())
        .singleElement()
        .extracting("storeName")
        .isEqualTo("Approved Store");
  }
}
