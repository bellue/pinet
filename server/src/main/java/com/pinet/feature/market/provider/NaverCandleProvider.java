package com.pinet.feature.market.provider;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.pinet.common.exception.ExternalApiException;
import com.pinet.common.exception.InvalidRequestException;
import com.pinet.config.NaverFinanceProperties;
import com.pinet.feature.market.domain.PriceCandle;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class NaverCandleProvider {

    private static final DateTimeFormatter DATE = DateTimeFormatter.BASIC_ISO_DATE;
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final Duration CACHE_DURATION = Duration.ofMinutes(10);
    private static final Duration INTRADAY_CACHE_DURATION = Duration.ofMinutes(1);
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final int NXT_OPEN_MINUTE = 8 * 60;
    private static final int NXT_CLOSE_MINUTE = 20 * 60;

    private final RestClient restClient;
    private final Map<String, CandleCache> cache = new ConcurrentHashMap<>();

    @Autowired
    public NaverCandleProvider(NaverFinanceProperties properties) {
        this(RestClient.builder().baseUrl(properties.chartBaseUrl()).build());
    }

    NaverCandleProvider(RestClient restClient) {
        this.restClient = restClient;
    }

    public List<PriceCandle> getCandles(String symbol, String timeframe, LocalDate from) {
        if (!List.of("minute1", "minute5", "minute15", "minute30", "hour1", "day", "week", "month").contains(timeframe)) {
            throw new InvalidRequestException("지원하지 않는 차트 주기입니다.");
        }
        String key = symbol + ":" + timeframe + ":" + from;
        CandleCache current = cache.get(key);
        if (current != null && current.expiresAt().isAfter(Instant.now())) {
            return current.candles();
        }

        if (isIntraday(timeframe)) {
            List<PriceCandle> candles = loadIntradayCandles(symbol, timeframe, from);
            cache.put(key, new CandleCache(candles, Instant.now().plus(INTRADAY_CACHE_DURATION)));
            return candles;
        }

        String start = from.format(DATE) + "0000";
        String end = LocalDate.now(SEOUL).plusDays(1).format(DATE) + "2359";
        List<NaverCandle> response = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/chart/domestic/item/{symbol}/{timeframe}")
                        .queryParam("startDateTime", start)
                        .queryParam("endDateTime", end)
                        .build(symbol, timeframe))
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
        if (response == null) {
            throw new ExternalApiException("과거 시세 응답이 비어 있습니다.");
        }
        List<PriceCandle> candles = response.stream()
                .filter(candle -> !parseDate(candle.localDate()).isBefore(from))
                .map(this::toPriceCandle)
                .toList();
        cache.put(key, new CandleCache(candles, Instant.now().plus(CACHE_DURATION)));
        return candles;
    }

    private List<PriceCandle> loadIntradayCandles(String symbol, String timeframe, LocalDate from) {
        LocalDate today = LocalDate.now(SEOUL);
        LocalDate startDate = from.isAfter(today.minusDays(10)) ? from : today.minusDays(10);
        List<NaverMinuteCandle> response = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/chart/domestic/item/{symbol}/minute")
                        .queryParam("startDateTime", startDate.format(DATE) + "0000")
                        .queryParam("endDateTime", today.plusDays(1).format(DATE) + "2359")
                        .build(symbol))
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
        if (response == null) {
            throw new ExternalApiException("분봉 시세 응답이 비어 있습니다.");
        }

        int interval = intervalMinutes(timeframe);
        Map<LocalDateTime, MinuteBucket> buckets = new LinkedHashMap<>();
        response.stream()
                .sorted(Comparator.comparing(NaverMinuteCandle::localDateTime))
                .forEach(candle -> {
                    LocalDateTime timestamp = LocalDateTime.parse(candle.localDateTime(), DATE_TIME);
                    int minuteOfDay = timestamp.getHour() * 60 + timestamp.getMinute();
                    if (minuteOfDay < NXT_OPEN_MINUTE || minuteOfDay > NXT_CLOSE_MINUTE) return;
                    int minutesFromOpen = minuteOfDay - NXT_OPEN_MINUTE;
                    int bucketMinute = NXT_OPEN_MINUTE + (minutesFromOpen / interval) * interval;
                    LocalDateTime bucketTime = timestamp.toLocalDate().atStartOfDay().plusMinutes(bucketMinute);
                    buckets.computeIfAbsent(bucketTime, ignored -> new MinuteBucket(candle)).add(candle);
                });

        List<PriceCandle> candles = new ArrayList<>();
        buckets.forEach((time, bucket) -> candles.add(new PriceCandle(
                time.atZone(SEOUL).toEpochSecond(),
                bucket.open,
                bucket.high,
                bucket.low,
                bucket.close,
                bucket.volume
        )));
        return List.copyOf(candles);
    }

    private boolean isIntraday(String timeframe) {
        return timeframe.startsWith("minute") || "hour1".equals(timeframe);
    }

    private int intervalMinutes(String timeframe) {
        return switch (timeframe) {
            case "minute1" -> 1;
            case "minute5" -> 5;
            case "minute15" -> 15;
            case "minute30" -> 30;
            case "hour1" -> 60;
            default -> throw new InvalidRequestException("지원하지 않는 분봉 주기입니다.");
        };
    }

    private PriceCandle toPriceCandle(NaverCandle candle) {
        String localDate = candle.localDate();
        String time = localDate.substring(0, 4) + "-" + localDate.substring(4, 6) + "-" + localDate.substring(6, 8);
        return new PriceCandle(time, candle.openPrice(), candle.highPrice(), candle.lowPrice(), candle.closePrice(), candle.volume());
    }

    private LocalDate parseDate(String value) {
        return LocalDate.parse(value, DATE);
    }

    private record CandleCache(List<PriceCandle> candles, Instant expiresAt) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverCandle(
            String localDate,
            double closePrice,
            double openPrice,
            double highPrice,
            double lowPrice,
            long accumulatedTradingVolume
    ) {
        long volume() {
            return accumulatedTradingVolume;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverMinuteCandle(
            String localDateTime,
            double currentPrice,
            double openPrice,
            double highPrice,
            double lowPrice,
            long accumulatedTradingVolume
    ) {
    }

    private static final class MinuteBucket {
        private final double open;
        private double high;
        private double low;
        private double close;
        private long volume;

        private MinuteBucket(NaverMinuteCandle candle) {
            this.open = candle.openPrice();
            this.high = candle.highPrice();
            this.low = candle.lowPrice();
            this.close = candle.currentPrice();
        }

        private void add(NaverMinuteCandle candle) {
            high = Math.max(high, candle.highPrice());
            low = Math.min(low, candle.lowPrice());
            close = candle.currentPrice();
            volume += candle.accumulatedTradingVolume();
        }
    }
}
