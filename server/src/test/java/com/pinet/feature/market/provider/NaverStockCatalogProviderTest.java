package com.pinet.feature.market.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.common.exception.ResourceNotFoundException;
import com.pinet.feature.market.domain.ListedStock;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class NaverStockCatalogProviderTest {

    @Test
    void loadsBothMarketsAndCachesCatalog() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://m.stock.naver.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NaverStockCatalogProvider provider = new NaverStockCatalogProvider(builder.build());
        server.expect(once(), request -> assertThat(request.getURI().getPath()).endsWith("/KOSPI"))
                .andRespond(withSuccess(response("005930", "삼성전자", "KOSPI"), MediaType.APPLICATION_JSON));
        server.expect(once(), request -> assertThat(request.getURI().getPath()).endsWith("/KOSDAQ"))
                .andRespond(withSuccess(response("247540", "에코프로비엠", "KOSDAQ"), MediaType.APPLICATION_JSON));

        List<ListedStock> results = provider.search("삼성", 20);
        List<ListedStock> normalized = provider.search("에코프로 비엠", 20);
        ListedStock cached = provider.getStock("247540");

        assertThat(results).extracting(ListedStock::symbol).containsExactly("005930");
        assertThat(cached.market()).isEqualTo("KOSDAQ");
        assertThat(normalized).extracting(ListedStock::symbol).containsExactly("247540");
        assertThat(provider.getTopMarketCap(1)).extracting(ListedStock::symbol).containsExactly("005930");
        assertThat(provider.getStocks()).hasSize(2);
        assertThatThrownBy(() -> provider.getStock("999999"))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("상장 종목을 찾을 수 없습니다.");
        server.verify();
    }

    private String response(String symbol, String name, String market) {
        return """
                {"totalCount":1,"stocks":[{
                  "itemCode":"%s",
                  "stockName":"%s",
                  "stockEndType":"stock",
                  "closePriceRaw":"285000",
                  "compareToPreviousClosePriceRaw":"7000",
                  "fluctuationsRatio":"2.52",
                  "accumulatedTradingVolumeRaw":"19919725",
                  "marketValue":"%s",
                  "marketValueHangeul":"1,666조",
                  "stockExchangeType":{"name":"%s"}
                }]}
                """.formatted(symbol, name, "005930".equals(symbol) ? "16661894" : "183600", market);
    }
}
