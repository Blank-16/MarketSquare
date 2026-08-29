package com.marketplace.auth.mfa;

import com.marketplace.auth.dto.AuthResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth/mfa")
public class MfaController {

  private final MfaService mfaService;

  public MfaController(MfaService mfaService) {
    this.mfaService = mfaService;
  }

  @GetMapping("/status")
  public MfaStatusResponse status(@AuthenticationPrincipal UUID userId) {
    return mfaService.status(userId);
  }

  @PostMapping("/enroll")
  public ResponseEntity<MfaEnrollmentResponse> enroll(@AuthenticationPrincipal UUID userId) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(mfaService.beginEnrollment(userId));
  }

  @PostMapping("/enroll/verify")
  public ResponseEntity<MfaEnrollmentVerificationResponse> completeEnrollment(
      @AuthenticationPrincipal UUID userId, @Valid @RequestBody TotpVerificationRequest request) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(mfaService.completeEnrollment(userId, request.code()));
  }

  @PostMapping("/verify")
  public ResponseEntity<AuthResponse> verifyTotp(
      @AuthenticationPrincipal UUID userId, @Valid @RequestBody TotpVerificationRequest request) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(mfaService.verifyTotp(userId, request.code()));
  }

  @PostMapping("/recovery-codes/verify")
  public ResponseEntity<AuthResponse> verifyRecoveryCode(
      @AuthenticationPrincipal UUID userId,
      @Valid @RequestBody RecoveryCodeVerificationRequest request) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(mfaService.verifyRecoveryCode(userId, request.recoveryCode()));
  }
}
