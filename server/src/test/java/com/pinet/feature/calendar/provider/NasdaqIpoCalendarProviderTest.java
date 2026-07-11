package com.pinet.feature.calendar.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.feature.calendar.domain.MarketEvent;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class NasdaqIpoCalendarProviderTest {

    @Test
    void combinesPricedAndUpcomingIpos() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.nasdaq.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NasdaqIpoCalendarProvider provider = new NasdaqIpoCalendarProvider(builder.build());
        server.expect(request -> assertThat(request.getURI().getQuery()).isEqualTo("date=2026-07"))
                .andRespond(withSuccess("""
                        {"data":{
                          "priced":{"rows":[{"dealID":"1","proposedTickerSymbol":"DONE","companyName":"Priced Inc.","proposedExchange":"NASDAQ","pricedDate":"7/2/2026"}]},
                          "upcoming":{"upcomingTable":{"rows":[{"dealID":"2","proposedTickerSymbol":"SKHY","companyName":"SK hynix Inc.","proposedExchange":"Nasdaq Global Select","expectedPriceDate":"7/10/2026"}]}}
                        }}
                        """, MediaType.APPLICATION_JSON));

        List<MarketEvent> events = provider.getEvents(YearMonth.of(2026, 7));

        assertThat(events).hasSize(2);
        assertThat(events).extracting(MarketEvent::stockName).containsExactly("Priced Inc.", "SK hynix Inc.");
        assertThat(events.get(1).title()).isEqualTo("미국 IPO/ADR 상장 예정");
        server.verify();
    }
}
