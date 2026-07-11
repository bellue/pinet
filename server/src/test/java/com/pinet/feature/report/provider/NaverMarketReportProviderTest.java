package com.pinet.feature.report.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.feature.report.domain.MarketResearchReport;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class NaverMarketReportProviderTest {

    @Test
    void returnsOnlyKospiAndKosdaqMarketReportsWithDetailedSummary() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://finance.naver.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        NaverMarketReportProvider provider = new NaverMarketReportProvider(builder.build(), "https://finance.naver.com");
        server.expect(request -> assertThat(request.getURI().getPath()).isEqualTo("/research/market_info_list.naver"))
                .andRespond(withSuccess(
                        listRow("36721", "마켓레이더 - 국내 증시 수급 회복", "신한투자증권", "26.07.10", true)
                                + listRow("36000", "오래된 국내 증시 자료", "테스트증권", "26.05.01", false),
                        MediaType.TEXT_HTML
                ));
        server.expect(request -> {
            assertThat(request.getURI().getPath()).isEqualTo("/research/market_info_read.naver");
            assertThat(request.getURI().getQuery()).contains("nid=36721");
        }).andRespond(withSuccess("""
                <th class="view_sbj">마켓레이더 - 풀리는 수급</th>
                <td class="view_cnt"><p><strong>KOSPI는 수급 회복으로 반등했습니다.</strong></p>
                <p><br>KOSDAQ도 성장주 중심으로 상승 종목이 확대됐습니다.
                <br>외국인 수급과 반도체 변동성을 다음 거래일에 확인해야 합니다.</p></td>
                <a href="https://stock.pstatic.net/stock-research/market/58/report.pdf">원문</a>
                """, MediaType.TEXT_HTML));

        List<MarketResearchReport> reports = provider.getReports();

        assertThat(reports).hasSize(1);
        assertThat(reports.getFirst().market()).isEqualTo("KOSPI·KOSDAQ");
        assertThat(reports.getFirst().broker()).isEqualTo("신한투자증권");
        assertThat(reports.getFirst().summary())
                .contains("KOSPI는 수급 회복으로 반등했습니다.", "KOSDAQ도 성장주 중심으로 상승 종목이 확대됐습니다.");
        assertThat(reports.getFirst().sourceUrl()).endsWith("/report.pdf");
        server.verify();
    }

    private String listRow(String id, String title, String broker, String date, boolean withPdf) {
        String pdf = withPdf
                ? "<a href=\"https://stock.pstatic.net/stock-research/market/58/report.pdf\">pdf</a>"
                : "";
        return """
                <table><tr>
                  <td><a href="market_info_read.naver?nid=%s&page=1">%s</a></td>
                  <td>%s</td><td class="file">%s</td>
                  <td class="date" style="padding-left:5px">%s</td><td class="date">1</td>
                </tr></table>
                """.formatted(id, title, broker, pdf, date);
    }
}
