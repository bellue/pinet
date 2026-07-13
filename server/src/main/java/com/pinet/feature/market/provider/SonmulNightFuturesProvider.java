package com.pinet.feature.market.provider;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.pinet.common.exception.ExternalApiException;
import com.pinet.config.SonmulProperties;
import com.pinet.feature.market.domain.PriceCandle;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class SonmulNightFuturesProvider {

    private static final Duration CACHE_DURATION = Duration.ofSeconds(30);
    private static final String SOURCE_PAGE = "https://sonmul.co.kr/futures/KOSPI200_NIGHT";

    private final RestClient restClient;
    private FuturesCache cache;

    @Autowired
    public SonmulNightFuturesProvider(SonmulProperties properties) {
        this(RestClient.builder().baseUrl(properties.baseUrl()).build());
    }

    SonmulNightFuturesProvider(RestClient restClient) {
        this.restClient = restClient;
    }

    public synchronized List<PriceCandle> getFiveMinuteCandles() {
        Instant now = Instant.now();
        if (cache != null && cache.expiresAt().isAfter(now)) return cache.candles();
        FuturesResponse response = restClient.get()
                .uri("/api/futures/KOSPI200_NIGHT/chart/minute?interval=5")
                .header(HttpHeaders.REFERER, SOURCE_PAGE)
                .header(HttpHeaders.USER_AGENT, "Mozilla/5.0")
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(FuturesResponse.class);
        if (response == null || !response.success() || response.data() == null || response.data().candles() == null) {
            if (cache != null) return cache.candles();
            throw new ExternalApiException("KOSPI 200 야간선물 응답이 비어 있습니다.");
        }
        List<PriceCandle> candles = response.data().candles().stream()
                .map(candle -> new PriceCandle(
                        OffsetDateTime.parse(candle.date()).toEpochSecond(),
                        candle.open(),
                        candle.high(),
                        candle.low(),
                        candle.close(),
                        candle.volume()
                ))
                .toList();
        cache = new FuturesCache(candles, now.plus(CACHE_DURATION));
        return candles;
    }

    private record FuturesCache(List<PriceCandle> candles, Instant expiresAt) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record FuturesResponse(boolean success, FuturesData data, String error) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record FuturesData(String symbol, String name, List<FuturesCandle> candles) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record FuturesCandle(String date, double open, double high, double low, double close, long volume) {
    }
}
