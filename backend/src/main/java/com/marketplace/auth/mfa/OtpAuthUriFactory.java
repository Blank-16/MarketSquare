package com.marketplace.auth.mfa;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Component;

@Component
public class OtpAuthUriFactory {

  private static final String ISSUER = "MarketSquare";

  public String create(String email, String encodedSecret) {
    String label = encode(ISSUER + ':' + email);
    return "otpauth://totp/"
        + label
        + "?secret="
        + encode(encodedSecret)
        + "&issuer="
        + encode(ISSUER)
        + "&algorithm=SHA1&digits=6&period=30";
  }

  private String encode(String value) {
    return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
  }
}
