package com.pinet.feature.market.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.feature.market.domain.PriceCandle;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class NaverCandleProviderTest {

    @Test
    void mapsLongTermDailyCandles() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.stock.naver.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NaverCandleProvider provider = new NaverCandleProvider(builder.build());
        server.expect(request -> {
            assertThat(request.getURI().getPath()).isEqualTo("/chart/domestic/item/005930/day");
            assertThat(request.getURI().getQuery()).contains("startDateTime=200001010000");
        }).andRespond(withSuccess("""
                [{
                  "localDate": "20000104",
                  "closePrice": 6110.0,
                  "openPrice": 6000.0,
                  "highPrice": 6110.0,
                  "lowPrice": 5660.0,
                  "accumulatedTradingVolume": 1483967
                }]
                """, MediaType.APPLICATION_JSON));

        List<PriceCandle> candles = provider.getCandles("005930", "day", LocalDate.of(2000, 1, 1));

        assertThat(candles).hasSize(1);
        assertThat(candles.getFirst().time()).isEqualTo("2000-01-04");
        assertThat(candles.getFirst().open()).isEqualTo(6_000);
        assertThat(candles.getFirst().volume()).isEqualTo(1_483_967);
        server.verify();
    }

    @Test
    void aggregatesActualMinutesIntoFiveMinuteCandles() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.stock.naver.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NaverCandleProvider provider = new NaverCandleProvider(builder.build());
        server.expect(request -> {
            assertThat(request.getURI().getPath()).isEqualTo("/chart/domestic/item/005930/minute");
            assertThat(request.getURI().getQuery()).contains("startDateTime=");
        }).andRespond(withSuccess("""
                [
                  {"localDateTime":"20260710090000","currentPrice":100.0,"openPrice":99.0,"highPrice":101.0,"lowPrice":98.0,"accumulatedTradingVolume":10},
                  {"localDateTime":"20260710090400","currentPrice":104.0,"openPrice":100.0,"highPrice":105.0,"lowPrice":100.0,"accumulatedTradingVolume":20},
                  {"localDateTime":"20260710090500","currentPrice":103.0,"openPrice":104.0,"highPrice":104.0,"lowPrice":102.0,"accumulatedTradingVolume":30}
                ]
                """, MediaType.APPLICATION_JSON));

        List<PriceCandle> candles = provider.getCandles("005930", "minute5", LocalDate.of(2000, 1, 1));

        assertThat(candles).hasSize(2);
        assertThat(candles.getFirst().open()).isEqualTo(99);
        assertThat(candles.getFirst().high()).isEqualTo(105);
        assertThat(candles.getFirst().close()).isEqualTo(104);
        assertThat(candles.getFirst().volume()).isEqualTo(30);
        assertThat(candles.get(1).volume()).isEqualTo(30);
        server.verify();
    }

    @Test
    void keepsOnlyNxtSessionCandlesFromEightToTwentyInSeoulTime() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.stock.naver.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NaverCandleProvider provider = new NaverCandleProvider(builder.build());
        server.expect(request -> assertThat(request.getURI().getPath()).isEqualTo("/chart/domestic/item/005930/minute"))
                .andRespond(withSuccess("""
                        [
                          {"localDateTime":"20260710075900","currentPrice":99.0,"openPrice":99.0,"highPrice":99.0,"lowPrice":99.0,"accumulatedTradingVolume":1},
                          {"localDateTime":"20260710080000","currentPrice":100.0,"openPrice":100.0,"highPrice":100.0,"lowPrice":100.0,"accumulatedTradingVolume":2},
                          {"localDateTime":"20260710200000","currentPrice":101.0,"openPrice":101.0,"highPrice":101.0,"lowPrice":101.0,"accumulatedTradingVolume":3},
                          {"localDateTime":"20260710200100","currentPrice":102.0,"openPrice":102.0,"highPrice":102.0,"lowPrice":102.0,"accumulatedTradingVolume":4}
                        ]
                        """, MediaType.APPLICATION_JSON));

        List<PriceCandle> candles = provider.getCandles("005930", "minute1", LocalDate.of(2000, 1, 1));
        ZoneId seoul = ZoneId.of("Asia/Seoul");

        assertThat(candles).hasSize(2);
        assertThat(toLocalTime(candles.getFirst(), seoul)).isEqualTo(LocalTime.of(8, 0));
        assertThat(toLocalTime(candles.get(1), seoul)).isEqualTo(LocalTime.of(20, 0));
        server.verify();
    }

    private LocalTime toLocalTime(PriceCandle candle, ZoneId zoneId) {
        return Instant.ofEpochSecond((Long) candle.time()).atZone(zoneId).toLocalTime();
    }
}
