package com.pinet.feature.calendar.provider;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class KrxDisclosureEventProviderTest {

    @Test
    void parsesImportantDisclosureRows() {
        KrxDisclosureEventProvider provider = new KrxDisclosureEventProvider(
                RestClient.builder().baseUrl("https://kind.krx.co.kr").build(),
                "https://kind.krx.co.kr"
        );

        List<KrxDisclosureEventProvider.DisclosureRow> rows = provider.parseRows("""
                <table><tr>
                  <td class="txc">2026-07-10 16:30</td>
                  <td><img alt="유가증권"><a onclick="companysummary_open('00593')" title="삼성전자">삼성전자</a></td>
                  <td><a onclick="openDisclsViewer('20260710000123')" title="영업(잠정)실적(공정공시)">공시</a></td>
                </tr></table>
                """);

        assertThat(rows).hasSize(1);
        assertThat(rows.getFirst().id()).isEqualTo("20260710000123");
        assertThat(rows.getFirst().stockName()).isEqualTo("삼성전자");
        assertThat(rows.getFirst().market()).isEqualTo("유가증권");
        assertThat(rows.getFirst().disclosedAt()).isEqualTo(LocalDate.of(2026, 7, 10));
        assertThat(rows.getFirst().disclosedTime()).isEqualTo("16:30");
    }
}
