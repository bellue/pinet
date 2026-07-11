package com.pinet.feature.report.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.feature.report.domain.ResearchReport;
import java.net.URI;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class NaverResearchReportProviderTest {

    @Test
    void mapsEveryReportWithinFifteenDaysAndResolvesOriginalPdf() {
        RestClient.Builder apiBuilder = RestClient.builder().baseUrl("https://m.stock.naver.com");
        RestClient.Builder researchBuilder = RestClient.builder().baseUrl("https://finance.naver.com");
        MockRestServiceServer apiServer = MockRestServiceServer.bindTo(apiBuilder).build();
        MockRestServiceServer researchServer = MockRestServiceServer.bindTo(researchBuilder).build();
        NaverResearchReportProvider provider = new NaverResearchReportProvider(
                apiBuilder.build(), researchBuilder.build(), "https://finance.naver.com"
        );
        researchServer.expect(request -> {
            assertThat(request.getURI().getPath()).isEqualTo("/research/company_list.naver");
            assertThat(request.getURI().getQuery()).contains("itemCode=005930", "page=1");
        }).andRespond(withSuccess(
                listRow("005930", "삼성전자", "93991", "메모리 이익 체력 확인", "하나증권", "26.07.08")
                        + listRow("005930", "삼성전자", "93000", "오래된 리포트", "테스트증권", "26.05.01"),
                MediaType.TEXT_HTML
        ));
        researchServer.expect(request -> assertThat(request.getURI().getPath()).isEqualTo("/research/company_read.naver"))
                .andRespond(withSuccess("""
                        <div class="view_info">목표가 <em class="money"><strong>480,000</strong></em>
                        | 투자의견 <em class="coment">Buy</em></div>
                        <td class="view_cnt"><p><strong>실적 추정치 상향</strong></p>
                        <p>2분기 매출액과 영업이익은 기존 추정치를 웃돌았습니다. 메모리 가격과 출하량이 개선돼 하반기 이익 전망도 상향할 여지가 있습니다.</p></td>
                        <a href="https://stock.pstatic.net/stock-research/company/57/report.pdf">원문</a>
                        """, MediaType.TEXT_HTML));

        List<ResearchReport> reports = provider.getReports("005930");
        URI original = provider.resolveOriginal("93991", "005930");

        assertThat(reports).hasSize(1);
        assertThat(reports.getFirst().broker()).isEqualTo("하나증권");
        assertThat(reports.getFirst().publishedAt()).isEqualTo("2026-07-08");
        assertThat(reports.getFirst().targetPrice()).isEqualTo(480_000);
        assertThat(reports.getFirst().opinion()).isEqualTo("Buy");
        assertThat(reports.getFirst().summary())
                .containsExactly(
                        "실적 추정치 상향",
                        "2분기 매출액과 영업이익은 기존 추정치를 웃돌았습니다.",
                        "메모리 가격과 출하량이 개선돼 하반기 이익 전망도 상향할 여지가 있습니다."
                );
        assertThat(original).isEqualTo(URI.create("https://stock.pstatic.net/stock-research/company/57/report.pdf"));
        apiServer.verify();
        researchServer.verify();
    }

    @Test
    void returnsEmptyWhenCompanyHasOnlyOlderReports() {
        RestClient.Builder apiBuilder = RestClient.builder().baseUrl("https://m.stock.naver.com");
        RestClient.Builder researchBuilder = RestClient.builder().baseUrl("https://finance.naver.com");
        MockRestServiceServer researchServer = MockRestServiceServer.bindTo(researchBuilder).build();
        NaverResearchReportProvider provider = new NaverResearchReportProvider(
                apiBuilder.build(), researchBuilder.build(), "https://finance.naver.com"
        );
        researchServer.expect(request -> assertThat(request.getURI().getQuery()).contains("itemCode=019210"))
                .andRespond(withSuccess(listRow("019210", "와이지-원", "90898", "아킬레스건이 성장요인으로 탈바꿈", "유안타증권", "26.03.12"), MediaType.TEXT_HTML));

        assertThat(provider.getReports("019210")).isEmpty();
        researchServer.verify();
    }

    private String listRow(String symbol, String stockName, String id, String title, String broker, String date) {
        return """
                <table><tr><th>종목명</th></tr><tr>
                  <td><a href="/item/main.naver?code=%s" title="%s" class="stock_item">%s</a></td>
                  <td><a href="company_read.naver?nid=%s&page=1&searchType=itemCode&itemCode=%s">%s</a></td>
                  <td>%s</td><td class="file"></td>
                  <td class="date" style="padding-left:5px">%s</td><td class="date">1</td>
                </tr></table>
                """.formatted(symbol, stockName, stockName, id, symbol, title, broker, date);
    }
}
