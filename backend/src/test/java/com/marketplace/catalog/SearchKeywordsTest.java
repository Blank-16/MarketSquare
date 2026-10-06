package com.marketplace.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.marketplace.catalog.service.SearchKeywords;
import org.junit.jupiter.api.Test;

class SearchKeywordsTest {

  @Test
  void blankInputBecomesNullAndOtherInputIsTrimmed() {
    assertThat(SearchKeywords.normalize(null)).isNull();
    assertThat(SearchKeywords.normalize("   ")).isNull();
    assertThat(SearchKeywords.normalize("  lamp ")).isEqualTo("lamp");
  }

  @Test
  void wildcardsAndTheEscapeCharacterBecomeLiterals() {
    assertThat(SearchKeywords.escapeLike("100%")).isEqualTo("100!%");
    assertThat(SearchKeywords.escapeLike("a_b")).isEqualTo("a!_b");
    assertThat(SearchKeywords.escapeLike("wow!")).isEqualTo("wow!!");
    assertThat(SearchKeywords.escapeLike("%_%_")).isEqualTo("!%!_!%!_");
  }

  @Test
  void ordinaryTextIsUnchanged() {
    assertThat(SearchKeywords.escapeLike("hand-thrown lamp")).isEqualTo("hand-thrown lamp");
  }
}
