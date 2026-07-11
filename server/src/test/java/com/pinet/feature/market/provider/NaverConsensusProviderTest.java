package com.pinet.feature.market.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.feature.market.domain.StockConsensus;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class NaverConsensusProviderTest {

    @Test
    void mapsActualConsensusFields() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://m.stock.naver.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NaverConsensusProvider provider = new NaverConsensusProvider(builder.build());
        server.expect(request -> assertThat(request.getURI().getPath()).endsWith("/005930/integration"))
                .andRespond(withSuccess("""
                        {"consensusInfo":{
                          "itemCode":"005930",
                          "createDate":"2026-07-09",
                          "recommMean":"4.04",
                          "priceTargetMean":"513,958"
                        }}
                        """, MediaType.APPLICATION_JSON));

        StockConsensus consensus = provider.getConsensus("005930");

        assertThat(consensus.asOf()).isEqualTo("2026-07-09");
        assertThat(consensus.recommendationMean()).isEqualTo(4.04);
        assertThat(consensus.targetPriceMean()).isEqualTo(513_958);
        assertThat(consensus.source()).isEqualTo("NAVER");
        server.verify();
    }
}
