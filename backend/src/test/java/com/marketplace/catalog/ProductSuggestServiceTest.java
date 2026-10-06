package com.marketplace.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.marketplace.catalog.service.ProductSuggestService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

class ProductSuggestServiceTest {

  private final NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
  private final ProductSuggestService service = new ProductSuggestService(jdbc);

  @Test
  void shortOrBlankQueriesNeverReachTheDatabase() {
    assertThat(service.suggest(null)).isEmpty();
    assertThat(service.suggest("  ab ")).isEmpty();
    assertThat(service.suggest("x".repeat(ProductSuggestService.MAX_QUERY_LENGTH + 1))).isEmpty();
    verifyNoInteractions(jdbc);
  }

  @Test
  @SuppressWarnings("unchecked")
  void likeWildcardsInUserInputAreEscapedAndLowerCased() {
    when(jdbc.query(anyString(), anyMap(), any(RowMapper.class))).thenReturn(List.of());

    service.suggest(" 100%_Off ");

    ArgumentCaptor<Map<String, Object>> parameters = ArgumentCaptor.forClass(Map.class);
    verify(jdbc).query(anyString(), parameters.capture(), any(RowMapper.class));
    assertThat(parameters.getValue())
        .containsEntry("pattern", "%100!%!_off%")
        .containsEntry("limit", ProductSuggestService.MAX_RESULTS);
  }
}
