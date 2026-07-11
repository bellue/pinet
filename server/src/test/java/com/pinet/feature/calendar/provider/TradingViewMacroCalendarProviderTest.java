package com.pinet.feature.calendar.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.feature.calendar.domain.MacroEvent;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class TradingViewMacroCalendarProviderTest {

    @Test
    void keepsMediumAndHighImportanceEventsAndTranslatesThem() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://economic-calendar.tradingview.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        TradingViewMacroCalendarProvider provider = new TradingViewMacroCalendarProvider(builder.build());
        server.expect(request -> assertThat(request.getURI().getQuery()).contains("countries=US,KR"))
                .andRespond(withSuccess("""
                        {"status":"ok","result":[
                          {"id":"1","title":"Non Farm Payrolls","country":"US","importance":1,"date":"2026-07-02T12:30:00.000Z","forecast":150,"previous":139,"unit":"K","source":"BLS","source_url":"https://bls.gov"},
                          {"id":"2","title":"Exports YoY","country":"KR","importance":0,"date":"2026-07-01T00:00:00.000Z","actual":10.2,"unit":"%"},
                          {"id":"3","title":"Minor Event","country":"US","importance":-1,"date":"2026-07-03T10:00:00.000Z"}
                        ]}
                        """, MediaType.APPLICATION_JSON));

        List<MacroEvent> events = provider.getEvents(YearMonth.of(2026, 7));

        assertThat(events).hasSize(2);
        assertThat(events.getFirst().title()).isEqualTo("한국 수출 증가율");
        assertThat(events.get(1).title()).isEqualTo("미국 비농업 고용지표(NFP)");
        assertThat(events.get(1).time()).isEqualTo("21:30");
        assertThat(events.get(1).importance()).isEqualTo(5);
        server.verify();
    }
}
