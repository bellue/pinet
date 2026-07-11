package com.pinet.feature.news.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.feature.news.domain.StockNews;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class NaverStockNewsProviderTest {

    @Test
    void flattensAndCleansActualNewsResponse() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://m.stock.naver.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NaverStockNewsProvider provider = new NaverStockNewsProvider(builder.build());
        server.expect(request -> {
            assertThat(request.getURI().getPath()).isEqualTo("/api/news/stock/005930");
            assertThat(request.getURI().getQuery()).contains("pageSize=5");
        }).andRespond(withSuccess("""
                [{"items":[{
                  "id":"6290000515255",
                  "officeName":"더팩트",
                  "datetime":"202607120001",
                  "title":"삼성전자 &amp; 반도체",
                  "body":"실제 기사 &quot;요약&quot;입니다.",
                  "mobileNewsUrl":"https://n.news.naver.com/mnews/article/629/0000515255"
                }]}]
                """, MediaType.APPLICATION_JSON));

        List<StockNews> news = provider.getNews("005930", "삼성전자", 5);

        assertThat(news).hasSize(1);
        assertThat(news.getFirst().title()).isEqualTo("삼성전자 & 반도체");
        assertThat(news.getFirst().summary()).isEqualTo("실제 기사 \"요약\"입니다.");
        assertThat(news.getFirst().publishedAt().toString()).isEqualTo("2026-07-12T00:01+09:00");
        server.verify();
    }
}
