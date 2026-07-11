package com.pinet.feature.market.provider;

import static org.assertj.core.api.Assertions.assertThat;

import com.pinet.feature.market.domain.StockQuote;
import org.junit.jupiter.api.Test;

class MockQuoteProviderTest {

    private final MockQuoteProvider provider = new MockQuoteProvider();

    @Test
    void returnsDemoQuoteForKnownSymbol() {
        StockQuote quote = provider.getQuote("005930");

        assertThat(quote.symbol()).isEqualTo("005930");
        assertThat(quote.price()).isPositive();
        assertThat(quote.volume()).isPositive();
        assertThat(quote.source()).isEqualTo("DEMO");
        assertThat(quote.updatedAt()).isNotNull();
    }
}
