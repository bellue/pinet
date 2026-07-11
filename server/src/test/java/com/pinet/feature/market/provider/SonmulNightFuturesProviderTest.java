package com.pinet.feature.market.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.feature.market.domain.PriceCandle;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class SonmulNightFuturesProviderTest {

    @Test
    void loadsNightFuturesCandlesWithBrowserHeaders() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://sonmul.co.kr");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(request -> {
            assertThat(request.getURI().getPath()).isEqualTo("/api/futures/KOSPI200_NIGHT/chart/minute");
            assertThat(request.getURI().getQuery()).isEqualTo("interval=5");
            assertThat(request.getHeaders().getFirst(HttpHeaders.REFERER)).isEqualTo("https://sonmul.co.kr/futures/KOSPI200_NIGHT");
            assertThat(request.getHeaders().getFirst(HttpHeaders.USER_AGENT)).isEqualTo("Mozilla/5.0");
        }).andRespond(withSuccess("""
                {
                  "success": true,
                  "data": {
                    "symbol": "KOSPI200_NIGHT",
                    "name": "KOSPI200 야간선물",
                    "candles": [{
                      "date": "2026-07-10T22:50:00+09:00",
                      "open": 1204.4,
                      "high": 1215.7,
                      "low": 1204.4,
                      "close": 1209.4,
                      "volume": 992
                    }]
                  }
                }
                """, MediaType.APPLICATION_JSON));

        List<PriceCandle> candles = new SonmulNightFuturesProvider(builder.build()).getFiveMinuteCandles();

        assertThat(candles).singleElement().satisfies(candle -> {
            assertThat(candle.open()).isEqualTo(1204.4);
            assertThat(candle.close()).isEqualTo(1209.4);
            assertThat(candle.volume()).isEqualTo(992);
            assertThat(candle.time()).isEqualTo(1783691400L);
        });
        server.verify();
    }
}
