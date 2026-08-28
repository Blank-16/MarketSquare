package com.marketplace.common.filter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

@ExtendWith(MockitoExtension.class)
class RateLimitFilterTest {

  @Mock private StringRedisTemplate redisTemplate;

  private RateLimitFilter filter;

  @BeforeEach
  void setUp() {
    filter = new RateLimitFilter(redisTemplate, new ObjectMapper());
  }

  @Test
  void sessionRefreshUsesASeparateBucketFromCredentialLogin() throws Exception {
    when(redisTemplate.execute(anyRedisScript(), anyList(), any())).thenReturn(1L);
    MockHttpServletRequest login = request("/api/v1/auth/login");
    MockHttpServletRequest refresh = request("/api/v1/auth/refresh");

    filter.doFilter(login, new MockHttpServletResponse(), new MockFilterChain());
    filter.doFilter(refresh, new MockHttpServletResponse(), new MockFilterChain());

    @SuppressWarnings("unchecked")
    ArgumentCaptor<List<String>> keys = ArgumentCaptor.forClass(List.class);
    verify(redisTemplate, org.mockito.Mockito.times(2))
        .execute(anyRedisScript(), keys.capture(), any());
    assertThat(keys.getAllValues())
        .containsExactly(
            List.of("rate-limit:auth_login:127.0.0.1"),
            List.of("rate-limit:auth_session:127.0.0.1"));
  }

  @Test
  void rejectedRequestUsesTheUniformApiErrorEnvelope() throws Exception {
    when(redisTemplate.execute(anyRedisScript(), anyList(), any())).thenReturn(11L);
    MockHttpServletResponse response = new MockHttpServletResponse();

    filter.doFilter(request("/api/v1/auth/login"), response, new MockFilterChain());

    assertThat(response.getStatus()).isEqualTo(429);
    assertThat(response.getHeader("Retry-After")).isEqualTo("60");
    assertThat(response.getContentAsString())
        .contains("\"code\":\"RATE_LIMIT_EXCEEDED\"")
        .contains("\"details\":[]");
  }

  private MockHttpServletRequest request(String uri) {
    MockHttpServletRequest request = new MockHttpServletRequest("POST", uri);
    request.setRemoteAddr("127.0.0.1");
    return request;
  }

  private RedisScript<Long> anyRedisScript() {
    return any();
  }
}
