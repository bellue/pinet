package com.pinet.feature.market.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.config.NaverFinanceProperties;
import com.pinet.feature.market.domain.StockQuote;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class NaverFinanceQuoteProviderTest {

    private static final String BASE_URL = "https://polling.finance.naver.com";

    @Test
    void mapsLiveQuoteAndUsesPollingCache() {
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NaverFinanceQuoteProvider provider = new NaverFinanceQuoteProvider(
                properties(),
                new MockQuoteProvider(),
                builder.build()
        );
        server.expect(once(), requestTo(BASE_URL + "/api/realtime/domestic/stock/005930"))
                .andRespond(withSuccess("""
                        {
                          "pollingInterval": 70000,
                          "datas": [{
                            "itemCode": "005930",
                            "closePriceRaw": "285000",
                            "compareToPreviousClosePriceRaw": "7000",
                            "fluctuationsRatioRaw": "2.52",
                            "accumulatedTradingVolumeRaw": "19919725",
                            "localTradedAt": "2026-07-10T15:30:00+09:00"
                          }]
                        }
                        """, MediaType.APPLICATION_JSON));

        StockQuote first = provider.getQuote("005930");
        StockQuote cached = provider.getQuote("005930");

        assertThat(first.price()).isEqualTo(285_000);
        assertThat(first.change()).isEqualTo(7_000);
        assertThat(first.changeRate()).isEqualTo(2.52);
        assertThat(first.volume()).isEqualTo(19_919_725);
        assertThat(first.source()).isEqualTo("NAVER");
        assertThat(cached).isEqualTo(first);
        server.verify();
    }

    @Test
    void prefersLatestNxtPriceAndIntegratedVolumeWhenAvailable() {
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NaverFinanceQuoteProvider provider = new NaverFinanceQuoteProvider(properties(), new MockQuoteProvider(), builder.build());
        server.expect(requestTo(BASE_URL + "/api/realtime/domestic/stock/005930"))
                .andRespond(withSuccess("""
                        {"pollingInterval":70000,"datas":[{
                          "itemCode":"005930",
                          "closePriceRaw":"285000",
                          "compareToPreviousClosePriceRaw":"7000",
                          "fluctuationsRatioRaw":"2.52",
                          "accumulatedTradingVolumeRaw":"19919725",
                          "marketStatus":"CLOSE",
                          "localTradedAt":"2026-07-10T15:30:00+09:00",
                          "compareToPreviousPrice":{"name":"RISING"},
                          "overMarketPriceInfo":{
                            "tradingSessionType":"AFTER_MARKET",
                            "overMarketStatus":"CLOSE",
                            "overPrice":"286,500",
                            "compareToPreviousClosePrice":"8,500",
                            "fluctuationsRatio":"3.06",
                            "localTradedAt":"2026-07-10T20:00:00+09:00",
                            "compareToPreviousPrice":{"name":"RISING"}
                          },
                          "integratedPriceInfo":{"accumulatedTradingVolumeRaw":"36607257"}
                        }]}
                        """, MediaType.APPLICATION_JSON));

        StockQuote quote = provider.getQuote("005930");

        assertThat(quote.price()).isEqualTo(286_500);
        assertThat(quote.change()).isEqualTo(8_500);
        assertThat(quote.changeRate()).isEqualTo(3.06);
        assertThat(quote.volume()).isEqualTo(36_607_257);
        assertThat(quote.source()).isEqualTo("NAVER_NXT");
        assertThat(quote.session()).isEqualTo("AFTER_MARKET");
        assertThat(quote.krxPrice()).isEqualTo(285_000);
        assertThat(quote.nxtPrice()).isEqualTo(286_500);
        server.verify();
    }

    @Test
    void fallsBackToDemoQuoteWhenUpstreamFails() {
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NaverFinanceQuoteProvider provider = new NaverFinanceQuoteProvider(
                properties(),
                new MockQuoteProvider(),
                builder.build()
        );
        server.expect(once(), requestTo(BASE_URL + "/api/realtime/domestic/stock/005930"))
                .andRespond(withServerError());

        StockQuote quote = provider.getQuote("005930");

        assertThat(quote.source()).isEqualTo("DEMO");
        assertThat(quote.price()).isPositive();
        server.verify();
    }

    private NaverFinanceProperties properties() {
        return new NaverFinanceProperties(BASE_URL, BASE_URL, BASE_URL, BASE_URL);
    }
}
