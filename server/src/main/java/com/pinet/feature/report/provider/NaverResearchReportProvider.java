package com.pinet.feature.report.provider;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.pinet.common.exception.ExternalApiException;
import com.pinet.common.exception.InvalidRequestException;
import com.pinet.config.NaverFinanceProperties;
import com.pinet.feature.report.domain.ResearchReport;
import java.net.URI;
import java.nio.charset.Charset;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Autowired;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.HtmlUtils;

@Component
public class NaverResearchReportProvider {

    private static final Logger log = LoggerFactory.getLogger(NaverResearchReportProvider.class);
    private static final Duration CACHE_DURATION = Duration.ofMinutes(10);
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final int RECENT_DAYS = 15;
    private static final int MAX_LIST_PAGES = 10;
    private static final Pattern PDF_URL = Pattern.compile("https://stock\\.pstatic\\.net/stock-research/[^\\\"'<> ]+\\.pdf");
    private static final Pattern TARGET_PRICE = Pattern.compile(
            "목표가\\s*<em[^>]*>\\s*<strong>([0-9,]+)</strong>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );
    private static final Pattern OPINION = Pattern.compile(
            "투자의견\\s*<em[^>]*class=[\\\"']coment[\\\"'][^>]*>([^<]+)</em>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );
    private static final Pattern TABLE_ROW = Pattern.compile("<tr[^>]*>([\\s\\S]*?)</tr>", Pattern.CASE_INSENSITIVE);
    private static final Pattern LIST_STOCK = Pattern.compile(
            "code=([0-9]{6})[^>]*title=[\\\"']([^\\\"']+)[\\\"'][^>]*class=[\\\"']stock_item[\\\"'][^>]*>",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern LIST_REPORT = Pattern.compile(
            "company_read\\.naver\\?nid=([0-9]+)[^\\\"']*[\\\"'][^>]*>([\\s\\S]*?)</a>\\s*</td>\\s*<td>([^<]*)</td>",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern LIST_DATE = Pattern.compile(
            "class=[\\\"']date[\\\"'][^>]*>([0-9]{2}\\.[0-9]{2}\\.[0-9]{2})</td>",
            Pattern.CASE_INSENSITIVE
    );
    private static final DateTimeFormatter LIST_DATE_FORMAT = DateTimeFormatter.ofPattern("yy.MM.dd");

    private final RestClient apiClient;
    private final RestClient researchClient;
    private final String researchBaseUrl;
    private final Map<String, ReportCache> cache = new ConcurrentHashMap<>();
    private final Map<String, DetailCache> detailCache = new ConcurrentHashMap<>();

    @Autowired
    public NaverResearchReportProvider(NaverFinanceProperties properties) {
        this(
                RestClient.builder().baseUrl(properties.apiBaseUrl()).build(),
                RestClient.builder().baseUrl(properties.researchBaseUrl()).build(),
                properties.researchBaseUrl()
        );
    }

    NaverResearchReportProvider(RestClient apiClient, RestClient researchClient, String researchBaseUrl) {
        this.apiClient = apiClient;
        this.researchClient = researchClient;
        this.researchBaseUrl = researchBaseUrl;
    }

    public List<ResearchReport> getReports(List<String> symbols) {
        return symbols.stream()
                .flatMap(symbol -> getReports(symbol).stream())
                .distinct()
                .sorted((left, right) -> right.publishedAt().compareTo(left.publishedAt()))
                .toList();
    }

    public List<ResearchReport> getReports(String symbol) {
        ReportCache current = cache.get(symbol);
        if (current != null && current.expiresAt().isAfter(Instant.now())) {
            return current.reports();
        }

        try {
            List<NaverResearch> recent = loadRecentReports(symbol);
            List<ResearchReport> reports = recent.stream().map(this::toResearchReport).toList();
            cache.put(symbol, new ReportCache(reports, Instant.now().plus(CACHE_DURATION)));
            return reports;
        } catch (RuntimeException exception) {
            if (current != null) return current.reports();
            log.warn("네이버 리포트 목록 조회에 실패해 종목 통합 API로 대체합니다: symbol={}, message={}", symbol, exception.getMessage());
            try {
                List<ResearchReport> fallback = loadIntegrationReports(symbol).stream()
                        .filter(report -> !parseBasicDate(report.wdt()).isBefore(recentCutoff()))
                        .map(this::toResearchReport)
                        .toList();
                cache.put(symbol, new ReportCache(fallback, Instant.now().plus(CACHE_DURATION)));
                return fallback;
            } catch (RuntimeException fallbackException) {
                throw new ExternalApiException("네이버 종목 리포트 요청에 실패했습니다.", fallbackException);
            }
        }
    }

    private List<NaverResearch> loadRecentReports(String symbol) {
        LocalDate cutoff = recentCutoff();
        Map<Long, NaverResearch> reports = new ConcurrentHashMap<>();
        for (int page = 1; page <= MAX_LIST_PAGES; page++) {
            String listPath = "/research/company_list.naver?searchType=itemCode&itemCode=" + symbol + "&page=" + page;
            byte[] body = researchClient.get().uri(listPath).retrieve().body(byte[].class);
            if (body == null) break;
            List<NaverResearch> pageReports = parseReportList(decodeHtml(body));
            if (pageReports.isEmpty()) break;
            pageReports.stream()
                    .filter(report -> !parseBasicDate(report.wdt()).isBefore(cutoff))
                    .forEach(report -> reports.putIfAbsent(report.id(), report));
            LocalDate oldest = pageReports.stream()
                    .map(report -> parseBasicDate(report.wdt()))
                    .min(LocalDate::compareTo)
                    .orElse(LocalDate.MIN);
            if (oldest.isBefore(cutoff)) break;
        }
        return reports.values().stream()
                .sorted((left, right) -> right.wdt().compareTo(left.wdt()))
                .toList();
    }

    private List<NaverResearch> parseReportList(String html) {
        List<NaverResearch> reports = new ArrayList<>();
        Matcher rows = TABLE_ROW.matcher(html);
        while (rows.find()) {
            String row = rows.group(1);
            Matcher stock = LIST_STOCK.matcher(row);
            Matcher report = LIST_REPORT.matcher(row);
            Matcher date = LIST_DATE.matcher(row);
            if (!stock.find() || !report.find() || !date.find()) continue;
            LocalDate publishedAt = LocalDate.parse(date.group(1), LIST_DATE_FORMAT);
            reports.add(new NaverResearch(
                    Long.parseLong(report.group(1)),
                    stock.group(1),
                    cleanText(stock.group(2)),
                    cleanText(report.group(3)),
                    cleanText(report.group(2)),
                    publishedAt.format(DateTimeFormatter.BASIC_ISO_DATE)
            ));
        }
        return reports;
    }

    private List<NaverResearch> loadIntegrationReports(String symbol) {
        IntegrationResponse response = apiClient.get()
                .uri("/api/stock/{symbol}/integration", symbol)
                .retrieve()
                .body(IntegrationResponse.class);
        return response == null || response.researches() == null ? List.of() : response.researches();
    }

    private LocalDate recentCutoff() {
        return LocalDate.now(SEOUL).minusDays(RECENT_DAYS);
    }

    private LocalDate parseBasicDate(String value) {
        return LocalDate.parse(value, DateTimeFormatter.BASIC_ISO_DATE);
    }

    private String cleanText(String value) {
        return HtmlUtils.htmlUnescape(value == null ? "" : value.replaceAll("<[^>]+>", " "))
                .replaceAll("\\s+", " ")
                .trim();
    }

    public URI resolveOriginal(String id, String symbol) {
        if (id == null || !id.matches("[0-9]+")) {
            throw new InvalidRequestException("리포트 ID가 올바르지 않습니다.");
        }
        return getDetail(id, symbol).originalUrl();
    }

    private ResearchReport toResearchReport(NaverResearch report) {
        ReportDetail detail;
        try {
            detail = getDetail(String.valueOf(report.id()), report.cd());
        } catch (RuntimeException exception) {
            log.warn("네이버 리포트 상세 조회에 실패해 기본 정보만 사용합니다: id={}, message={}", report.id(), exception.getMessage());
            detail = emptyDetail(String.valueOf(report.id()), report.cd());
        }
        return new ResearchReport(
                String.valueOf(report.id()),
                report.cd(),
                report.nm(),
                report.bnm(),
                "",
                report.tit(),
                detail.opinion(),
                detail.targetPrice(),
                null,
                formatDate(report.wdt()),
                detail.summary(),
                "/api/v1/reports/" + report.id() + "/original?symbol=" + report.cd()
        );
    }

    private ReportDetail getDetail(String id, String symbol) {
        String key = symbol + ":" + id;
        DetailCache current = detailCache.get(key);
        if (current != null && current.expiresAt().isAfter(Instant.now())) {
            return current.detail();
        }

        String detailPath = detailPath(id, symbol);
        byte[] body = researchClient.get().uri(detailPath).retrieve().body(byte[].class);
        if (body == null) {
            ReportDetail detail = emptyDetail(id, symbol);
            detailCache.put(key, new DetailCache(detail, Instant.now().plus(CACHE_DURATION)));
            return detail;
        }

        String html = decodeHtml(body);
        ReportDetail detail = new ReportDetail(
                findOriginalUrl(html, detailPath),
                findText(OPINION, html),
                findPrice(html),
                NaverReportSummaryParser.extract(html)
        );
        detailCache.put(key, new DetailCache(detail, Instant.now().plus(CACHE_DURATION)));
        return detail;
    }

    private URI findOriginalUrl(String html, String detailPath) {
        Matcher matcher = PDF_URL.matcher(html);
        return matcher.find() ? URI.create(matcher.group()) : URI.create(researchBaseUrl + detailPath);
    }

    private Long findPrice(String html) {
        String value = findText(TARGET_PRICE, html);
        return value == null ? null : Long.parseLong(value.replace(",", ""));
    }

    private String findText(Pattern pattern, String html) {
        Matcher matcher = pattern.matcher(html);
        return matcher.find() ? HtmlUtils.htmlUnescape(matcher.group(1)).trim() : null;
    }

    private ReportDetail emptyDetail(String id, String symbol) {
        return new ReportDetail(URI.create(researchBaseUrl + detailPath(id, symbol)), null, null, List.of());
    }

    private String detailPath(String id, String symbol) {
        return "/research/company_read.naver?nid=" + id
                + "&searchType=itemCode&itemCode=" + symbol;
    }

    private String decodeHtml(byte[] body) {
        String utf8 = new String(body, Charset.forName("UTF-8"));
        if (utf8.contains("목표가") || utf8.contains("투자의견") || utf8.contains("종목분석") || utf8.contains("종목명")) {
            return utf8;
        }
        return new String(body, Charset.forName("EUC-KR"));
    }

    private String formatDate(String value) {
        if (value == null || value.length() != 8) return value;
        return value.substring(0, 4) + "-" + value.substring(4, 6) + "-" + value.substring(6, 8);
    }

    private record ReportCache(List<ResearchReport> reports, Instant expiresAt) {
    }

    private record DetailCache(ReportDetail detail, Instant expiresAt) {
    }

    private record ReportDetail(URI originalUrl, String opinion, Long targetPrice, List<String> summary) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record IntegrationResponse(List<NaverResearch> researches) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverResearch(long id, String cd, String nm, String bnm, String tit, String wdt) {
    }
}
