package com.pinet.feature.market.provider;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.pinet.config.NaverFinanceProperties;
import com.pinet.feature.market.domain.StockQuote;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
@Primary
@ConditionalOnProperty(name = "pinet.kis.enabled", havingValue = "false", matchIfMissing = true)
public class NaverFinanceQuoteProvider implements QuoteProvider {

    private static final Logger log = LoggerFactory.getLogger(NaverFinanceQuoteProvider.class);
    private static final long DEFAULT_POLLING_INTERVAL_MS = 2_000;
    private static final long MAX_POLLING_INTERVAL_MS = 70_000;
    private static final long FAILURE_RETRY_INTERVAL_MS = 5_000;

    private final MockQuoteProvider fallbackProvider;
    private final RestClient restClient;
    private final Map<String, StockQuote> cache = new ConcurrentHashMap<>();
    private volatile Instant nextRefreshAt = Instant.EPOCH;

    @Autowired
    public NaverFinanceQuoteProvider(NaverFinanceProperties properties, MockQuoteProvider fallbackProvider) {
        this(properties, fallbackProvider, RestClient.builder().baseUrl(properties.baseUrl()).build());
    }

    NaverFinanceQuoteProvider(
            NaverFinanceProperties properties,
            MockQuoteProvider fallbackProvider,
            RestClient restClient
    ) {
        this.fallbackProvider = fallbackProvider;
        this.restClient = restClient;
    }

    @Override
    public StockQuote getQuote(String symbol) {
        return getQuotes(List.of(symbol)).getFirst();
    }

    @Override
    public List<StockQuote> getQuotes(List<String> symbols) {
        List<StockQuote> cached = getCachedQuotes(symbols);
        if (cached != null && nextRefreshAt.isAfter(Instant.now())) {
            return cached;
        }
        return refreshQuotes(symbols);
    }

    private synchronized List<StockQuote> refreshQuotes(List<String> symbols) {
        List<StockQuote> cached = getCachedQuotes(symbols);
        if (cached != null && nextRefreshAt.isAfter(Instant.now())) {
            return cached;
        }

        try {
            NaverResponse response = restClient.get()
                    .uri("/api/realtime/domestic/stock/{symbols}", String.join(",", symbols))
                    .retrieve()
                    .body(NaverResponse.class);
            if (response == null || response.datas() == null) {
                throw new IllegalStateException("네이버 금융 현재가 응답이 비어 있습니다.");
            }

            Map<String, NaverQuote> responseBySymbol = response.datas().stream()
                    .collect(Collectors.toMap(NaverQuote::itemCode, Function.identity()));
            List<StockQuote> quotes = symbols.stream()
                    .map(symbol -> toStockQuote(symbol, responseBySymbol.get(symbol)))
                    .toList();
            quotes.forEach(quote -> cache.put(quote.symbol(), quote));

            long pollingInterval = response.pollingInterval() > 0
                    ? response.pollingInterval()
                    : DEFAULT_POLLING_INTERVAL_MS;
            pollingInterval = Math.min(Math.max(pollingInterval, 1_000), MAX_POLLING_INTERVAL_MS);
            nextRefreshAt = Instant.now().plusMillis(pollingInterval);
            return quotes;
        } catch (RuntimeException exception) {
            log.warn("네이버 금융 현재가 조회에 실패해 이전 시세 또는 DEMO 시세를 사용합니다: {}", exception.getMessage());
            nextRefreshAt = Instant.now().plusMillis(FAILURE_RETRY_INTERVAL_MS);
            List<StockQuote> stale = getCachedQuotes(symbols);
            return stale != null ? stale : symbols.stream().map(fallbackProvider::getQuote).toList();
        }
    }

    private StockQuote toStockQuote(String symbol, NaverQuote quote) {
        if (quote == null) {
            return fallbackProvider.getQuote(symbol);
        }
        long krxPrice = parseLong(quote.currentPrice());
        Instant krxUpdatedAt = parseUpdatedAt(quote.localTradedAt());
        NaverOverMarketPrice overMarket = quote.overMarketPriceInfo();
        Instant nxtUpdatedAt = overMarket == null ? Instant.EPOCH : parseUpdatedAt(overMarket.localTradedAt());
        boolean useNxt = overMarket != null
                && overMarket.overPrice() != null
                && !overMarket.overPrice().isBlank()
                && !nxtUpdatedAt.isBefore(krxUpdatedAt);
        long price = useNxt ? parseLong(overMarket.overPrice()) : krxPrice;
        long change = useNxt
                ? signedLong(overMarket.change(), overMarket.direction())
                : signedLong(quote.change(), quote.direction());
        double changeRate = useNxt
                ? signedDouble(overMarket.changeRate(), overMarket.direction())
                : signedDouble(quote.changeRate(), quote.direction());
        long volume = quote.integratedPriceInfo() != null
                && quote.integratedPriceInfo().volume() != null
                ? parseLong(quote.integratedPriceInfo().volume())
                : parseLong(quote.volume());
        return new StockQuote(
                symbol,
                price,
                change,
                changeRate,
                volume,
                useNxt ? "NAVER_NXT" : source(),
                useNxt ? nxtUpdatedAt : krxUpdatedAt,
                useNxt ? overMarket.tradingSessionType() : "REGULAR",
                useNxt ? overMarket.overMarketStatus() : quote.marketStatus(),
                krxPrice,
                useNxt ? price : null
        );
    }

    private long signedLong(String value, Direction direction) {
        long parsed = parseLong(value);
        return direction != null && "FALLING".equals(direction.name()) ? -Math.abs(parsed) : parsed;
    }

    private double signedDouble(String value, Direction direction) {
        double parsed = parseDouble(value);
        return direction != null && "FALLING".equals(direction.name()) ? -Math.abs(parsed) : parsed;
    }

    private List<StockQuote> getCachedQuotes(List<String> symbols) {
        List<StockQuote> quotes = symbols.stream().map(cache::get).toList();
        return quotes.stream().anyMatch(quote -> quote == null) ? null : quotes;
    }

    private long parseLong(String value) {
        return Long.parseLong(value == null || value.isBlank() ? "0" : value.replace(",", "").trim());
    }

    private double parseDouble(String value) {
        return Double.parseDouble(value == null || value.isBlank() ? "0" : value.trim());
    }

    private Instant parseUpdatedAt(String value) {
        try {
            return OffsetDateTime.parse(value).toInstant();
        } catch (DateTimeParseException | NullPointerException exception) {
            return Instant.now();
        }
    }

    @Override
    public String source() {
        return "NAVER";
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverResponse(long pollingInterval, List<NaverQuote> datas) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverQuote(
            String itemCode,
            @JsonProperty("closePriceRaw") String currentPrice,
            @JsonProperty("compareToPreviousClosePriceRaw") String change,
            @JsonProperty("fluctuationsRatioRaw") String changeRate,
            @JsonProperty("accumulatedTradingVolumeRaw") String volume,
            String localTradedAt,
            String marketStatus,
            @JsonProperty("compareToPreviousPrice") Direction direction,
            NaverOverMarketPrice overMarketPriceInfo,
            IntegratedPriceInfo integratedPriceInfo
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverOverMarketPrice(
            String tradingSessionType,
            String overMarketStatus,
            String overPrice,
            @JsonProperty("compareToPreviousClosePrice") String change,
            @JsonProperty("fluctuationsRatio") String changeRate,
            String localTradedAt,
            @JsonProperty("compareToPreviousPrice") Direction direction
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record IntegratedPriceInfo(@JsonProperty("accumulatedTradingVolumeRaw") String volume) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Direction(String name) {
    }
}
