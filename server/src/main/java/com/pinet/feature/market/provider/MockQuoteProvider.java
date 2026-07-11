package com.pinet.feature.market.provider;

import com.pinet.feature.market.domain.StockQuote;
import java.time.Instant;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "pinet.kis.enabled", havingValue = "false", matchIfMissing = true)
public class MockQuoteProvider implements QuoteProvider {

    private static final Map<String, Long> BASE_PRICES = Map.of(
            "005930", 84_200L,
            "000660", 238_500L,
            "035420", 214_000L,
            "005380", 286_000L,
            "247540", 188_400L
    );

    @Override
    public StockQuote getQuote(String symbol) {
        long basePrice = BASE_PRICES.getOrDefault(symbol, 50_000L);
        double phase = (System.currentTimeMillis() / 2_500.0) + Math.abs(symbol.hashCode() % 17);
        long movement = Math.round(Math.sin(phase) * basePrice * 0.001 / 100.0) * 100;
        long price = Math.max(100, basePrice + movement);
        long previousClose = Math.round(basePrice * 0.985 / 100.0) * 100;
        long change = price - previousClose;
        double changeRate = previousClose == 0 ? 0 : change * 100.0 / previousClose;
        long volume = 8_000_000L + Math.abs((System.currentTimeMillis() / 1_000 + symbol.hashCode()) % 9_000_000L);
        return new StockQuote(symbol, price, change, changeRate, volume, source(), Instant.now());
    }

    @Override
    public String source() {
        return "DEMO";
    }
}
