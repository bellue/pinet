package com.pinet.feature.calendar.provider;

import static org.assertj.core.api.Assertions.assertThat;

import com.pinet.feature.calendar.domain.MarketEvent;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class KrxListingEventProviderTest {

    @Test
    void parsesDomesticListingRows() {
        KrxListingEventProvider provider = new KrxListingEventProvider(
                RestClient.builder().baseUrl("https://kind.krx.co.kr").build(),
                "https://kind.krx.co.kr"
        );

        List<MarketEvent> events = provider.parseEvents("""
                <table><tr onclick="fnDetailView('12345','20260710000123')">
                  <td><img alt="코스닥"><a title="테스트바이오">테스트바이오</a></td>
                  <td>2026-07-10</td><td>신규상장</td><td>보통주</td><td>바이오</td>
                </tr></table>
                """);

        assertThat(events).hasSize(1);
        assertThat(events.getFirst().symbol()).isEqualTo("123450");
        assertThat(events.getFirst().date()).isEqualTo(LocalDate.of(2026, 7, 10));
        assertThat(events.getFirst().eventType()).isEqualTo("LISTING");
        assertThat(events.getFirst().title()).isEqualTo("신규상장 · 보통주");
    }
}
