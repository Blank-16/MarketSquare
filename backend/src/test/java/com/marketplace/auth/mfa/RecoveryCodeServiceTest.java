package com.marketplace.auth.mfa;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class RecoveryCodeServiceTest {

  @Test
  void issuesUniqueCodesAndRetainsStableHashes() {
    RecoveryCodeService service = new RecoveryCodeService();

    var codes = service.issue();

    assertThat(codes).hasSize(RecoveryCodeService.RECOVERY_CODE_COUNT);
    assertThat(codes)
        .extracting(RecoveryCodeService.IssuedRecoveryCode::value)
        .doesNotHaveDuplicates();
    RecoveryCodeService.IssuedRecoveryCode first = codes.getFirst();
    assertThat(service.hash(first.value().toLowerCase(java.util.Locale.ROOT).replace("-", "")))
        .isEqualTo(first.hash());
    assertThat(first.hash()).hasSize(64).doesNotContain(first.value());
  }
}
