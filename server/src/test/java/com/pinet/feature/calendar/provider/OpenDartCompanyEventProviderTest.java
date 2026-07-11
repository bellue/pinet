package com.pinet.feature.calendar.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.pinet.feature.calendar.domain.MarketEvent;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class OpenDartCompanyEventProviderTest {

    private static final Clock CLOCK = Clock.fixed(
            Instant.parse("2026-07-12T03:00:00Z"),
            ZoneId.of("Asia/Seoul")
    );

    @Test
    void extractsOfficialEarningsDateFromDisclosureDocument() throws IOException {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://opendart.fss.or.kr");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(request -> {
            assertThat(request.getURI().getPath()).isEqualTo("/api/corpCode.xml");
            assertThat(request.getURI().getQuery()).contains("crtfc_key=test-key");
        }).andRespond(withSuccess(zip("CORPCODE.xml", """
                <result><list><corp_code>00126380</corp_code><corp_name>삼성전자</corp_name><stock_code>005930</stock_code></list></result>
                """), MediaType.APPLICATION_OCTET_STREAM));
        server.expect(request -> {
            assertThat(request.getURI().getPath()).isEqualTo("/api/list.json");
            assertThat(request.getURI().getQuery()).contains("corp_code=00126380");
        }).andRespond(withSuccess("""
                {
                  "status":"000",
                  "message":"정상",
                  "total_page":1,
                  "list":[{
                    "rcept_no":"20260712000001",
                    "corp_cls":"Y",
                    "corp_name":"삼성전자",
                    "report_nm":"결산실적공시 예고(안내공시)",
                    "rcept_dt":"20260712"
                  }]
                }
                """, MediaType.APPLICATION_JSON));
        server.expect(request -> {
            assertThat(request.getURI().getPath()).isEqualTo("/api/document.xml");
            assertThat(request.getURI().getQuery()).contains("rcept_no=20260712000001");
        }).andRespond(withSuccess(zip("report.xml", """
                <document><table><tr><td>공시 예정일</td><td>2026년 7월 30일 오전 10시</td></tr></table></document>
                """), MediaType.APPLICATION_OCTET_STREAM));

        OpenDartCompanyEventProvider provider = new OpenDartCompanyEventProvider(builder.build(), "test-key", CLOCK);
        List<MarketEvent> events = provider.getEvents(YearMonth.of(2026, 7), "005930", "삼성전자");

        assertThat(events).singleElement().satisfies(event -> {
            assertThat(event.eventType()).isEqualTo("EARNINGS");
            assertThat(event.date().toString()).isEqualTo("2026-07-30");
            assertThat(event.time()).isEqualTo("10:00");
            assertThat(event.source()).isEqualTo("OpenDART 공식 공시");
        });
        server.verify();
    }

    @Test
    void skipsAllOpenDartCallsWhenApiKeyIsMissing() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://opendart.fss.or.kr");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenDartCompanyEventProvider provider = new OpenDartCompanyEventProvider(builder.build(), "", CLOCK);

        assertThat(provider.getEvents(YearMonth.of(2026, 7), "005930", "삼성전자")).isEmpty();
        server.verify();
    }

    private byte[] zip(String filename, String content) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(output, StandardCharsets.UTF_8)) {
            zip.putNextEntry(new ZipEntry(filename));
            zip.write(content.getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
        }
        return output.toByteArray();
    }
}
