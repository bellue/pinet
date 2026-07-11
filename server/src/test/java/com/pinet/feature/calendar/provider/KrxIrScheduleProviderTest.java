package com.pinet.feature.calendar.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.feature.calendar.domain.MarketEvent;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class KrxIrScheduleProviderTest {

    @Test
    void loadsMonthlyEventsAndKeepsKoreanEntryForLanguageDuplicates() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://kind.krx.co.kr");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        KrxIrScheduleProvider provider = new KrxIrScheduleProvider(builder.build(), "https://kind.krx.co.kr");
        server.expect(requestTo("https://kind.krx.co.kr/corpgeneral/irschedule.do"))
                .andExpect(content().string(org.hamcrest.Matchers.allOf(
                        org.hamcrest.Matchers.containsString("method=searchIRScheduleSub"),
                        org.hamcrest.Matchers.containsString("fromDate=2026-07-01"),
                        org.hamcrest.Matchers.containsString("toDate=2026-07-31"),
                        org.hamcrest.Matchers.containsString("currentPageSize=3000")
                )))
                .andRespond(withSuccess(table(
                        row("유가증권", "삼성전자", "00593", "45065", "2026년 2분기 경영실적 발표", "온라인", "2026-07-30", "10:00"),
                        row("유가증권", "삼성전자", "00593", "45066", "Announce 2Q 2026 results", "온라인", "2026-07-30", "10:00"),
                        row("유가증권", "신한지주", "05555", "45086", "2026년 2분기 경영실적 발표", "본사", "2026-07-23", "14:00")
                ), MediaType.TEXT_HTML));

        List<MarketEvent> events = provider.getEvents(YearMonth.of(2026, 7));

        assertThat(events).hasSize(2);
        assertThat(events.getFirst().stockName()).isEqualTo("신한지주");
        assertThat(events.getLast().symbol()).isEqualTo("005930");
        assertThat(events.getLast().title()).isEqualTo("2026년 2분기 경영실적 발표");
        assertThat(events.getLast().sourceUrl()).contains("irSeq=45065");
        server.verify();
    }

    private String table(String... rows) {
        return "<table><tbody>" + String.join("", rows) + "</tbody></table>";
    }

    private String row(String market, String company, String code, String id, String title, String location, String date, String time) {
        return """
                <tr><td>1</td><td><img alt="%s"/><a title="%s" onclick="companysummary_open('%s'); return false;">%s</a></td>
                <td><a title="%s" onclick="fnDetailView('%s'); return false;">%s</a></td><td>%s</td>
                <td class="txc">%s</td><td class="txc">%s</td></tr>
                """.formatted(market, company, code, company, title, id, title, location, date, time);
    }
}
