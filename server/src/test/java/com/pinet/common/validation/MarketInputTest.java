package com.pinet.common.validation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.pinet.common.exception.InvalidRequestException;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;

class MarketInputTest {

    @Test
    void normalizesDomesticAndQuoteSymbols() {
        assertThat(MarketInput.domesticSymbol(" 005930 ")).isEqualTo("005930");
        assertThat(MarketInput.quoteSymbol(" q123456 ")).isEqualTo("Q123456");
        assertThat(MarketInput.domesticSymbols(List.of("005930", " 005930 ", "000660")))
                .containsExactly("005930", "000660");
    }

    @Test
    void rejectsInvalidSymbolsAndBatchSizes() {
        assertThatThrownBy(() -> MarketInput.domesticSymbol("Q123456"))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessage("종목코드는 6자리 숫자여야 합니다.");
        assertThatThrownBy(() -> MarketInput.domesticSymbols(List.of(), 10, "size error"))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessage("size error");
        assertThatThrownBy(() -> MarketInput.domesticSymbols(List.of("005930", "000660"), 1, "size error"))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessage("size error");
    }

    @Test
    void validatesYearMonth() {
        assertThat(MarketInput.yearMonth(2026, 7)).isEqualTo(YearMonth.of(2026, 7));
        assertThatThrownBy(() -> MarketInput.yearMonth(2026, 13))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessage("조회 월이 올바르지 않습니다.");
    }
}
