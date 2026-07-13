package com.pinet.feature.market.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.pinet.common.exception.InvalidRequestException;
import com.pinet.feature.market.domain.StockQuote;
import com.pinet.feature.market.provider.QuoteProvider;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class MarketQuoteServiceTest {

    private final MarketQuoteService service = new MarketQuoteService(new StubQuoteProvider());

    @Test
    void normalizesAndReturnsQuote() {
        StockQuote quote = service.getQuote(" 005930 ");

        assertThat(quote.symbol()).isEqualTo("005930");
        assertThat(quote.source()).isEqualTo("TEST");
    }

    @Test
    void removesDuplicateSymbolsInBatch() {
        List<StockQuote> quotes = service.getQuotes(List.of("005930", "005930", "000660"));

        assertThat(quotes).extracting(StockQuote::symbol).containsExactly("005930", "000660");
    }

    @Test
    void rejectsInvalidSymbol() {
        assertThatThrownBy(() -> service.getQuote("samsung"))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessageContaining("종목코드");
    }

    @Test
    void rejectsMoreThanTwentySymbols() {
        List<String> symbols = java.util.stream.IntStream.range(0, 21)
                .mapToObj(value -> String.format("%06d", value))
                .toList();

        assertThatThrownBy(() -> service.getQuotes(symbols))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessageContaining("최대 20개");
    }

    private static class StubQuoteProvider implements QuoteProvider {
        @Override
        public StockQuote getQuote(String symbol) {
            return new StockQuote(symbol, 84_200, 1_200, 1.45, 10_000_000, source(), Instant.now(), "REGULAR", "OPEN", 84_200L, null);
        }

        @Override
        public String source() {
            return "TEST";
        }
    }
}
