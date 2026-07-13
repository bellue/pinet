package com.pinet.feature.report.provider;

import com.pinet.common.exception.ExternalApiException;
import com.pinet.config.NaverFinanceProperties;
import com.pinet.feature.report.domain.MarketResearchReport;
import java.net.URI;
import java.nio.charset.Charset;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.HtmlUtils;

@Component
public class NaverMarketReportProvider {

    private static final Logger log = LoggerFactory.getLogger(NaverMarketReportProvider.class);
    private static final Duration CACHE_DURATION = Duration.ofMinutes(10);
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final int RECENT_DAYS = 15;
    private static final int MAX_LIST_PAGES = 20;
    private static final Pattern TABLE_ROW = Pattern.compile("<tr[^>]*>([\\s\\S]*?)</tr>", Pattern.CASE_INSENSITIVE);
    private static final Pattern LIST_REPORT = Pattern.compile(
            "market_info_read\\.naver\\?nid=([0-9]+)[^\\\"']*[\\\"'][^>]*>([\\s\\S]*?)</a>\\s*</td>\\s*<td>([^<]*)</td>",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern LIST_DATE = Pattern.compile(
            "class=[\\\"']date[\\\"'][^>]*>([0-9]{2}\\.[0-9]{2}\\.[0-9]{2})</td>",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern PDF_URL = Pattern.compile(
            "https://stock\\.pstatic\\.net/stock-research/market/[^\\\"'<> ]+\\.pdf",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DETAIL_TITLE = Pattern.compile(
            "class=[\\\"']view_sbj[\\\"'][^>]*>\\s*([^<]+)",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DOMESTIC_HINT = Pattern.compile(
            "KOSPI|KOSDAQ|코스피|코스닥|국내|한국|마켓\\s*레이더|주식시황|마감\\s*시황|신한생각|모닝코멘트|Morning\\s*(Brief|Snapshot)|Daily\\s*Market|Market\\s*(Radar|Odds)",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern KOSPI = Pattern.compile("KOSPI|코스피", Pattern.CASE_INSENSITIVE);
    private static final Pattern KOSDAQ = Pattern.compile("KOSDAQ|코스닥", Pattern.CASE_INSENSITIVE);
    private static final DateTimeFormatter LIST_DATE_FORMAT = DateTimeFormatter.ofPattern("yy.MM.dd");

    private final RestClient researchClient;
    private final String researchBaseUrl;
    private volatile ReportCache cache;

    @Autowired
    public NaverMarketReportProvider(NaverFinanceProperties properties) {
        this(RestClient.builder().baseUrl(properties.researchBaseUrl()).build(), properties.researchBaseUrl());
    }

    NaverMarketReportProvider(RestClient researchClient, String researchBaseUrl) {
        this.researchClient = researchClient;
        this.researchBaseUrl = researchBaseUrl;
    }

    public List<MarketResearchReport> getReports() {
        ReportCache current = cache;
        if (current != null && current.expiresAt().isAfter(Instant.now())) return current.reports();

        try {
            List<MarketResearchReport> reports = loadRecentReports().stream()
                    .filter(item -> DOMESTIC_HINT.matcher(item.title()).find())
                    .map(this::toMarketReport)
                    .flatMap(Optional::stream)
                    .sorted((left, right) -> right.publishedAt().compareTo(left.publishedAt()))
                    .toList();
            cache = new ReportCache(reports, Instant.now().plus(CACHE_DURATION));
            return reports;
        } catch (RuntimeException exception) {
            if (current != null) return current.reports();
            throw new ExternalApiException("네이버 시장 리포트 요청에 실패했습니다.", exception);
        }
    }

    private List<MarketReportItem> loadRecentReports() {
        LocalDate cutoff = LocalDate.now(SEOUL).minusDays(RECENT_DAYS);
        Map<String, MarketReportItem> reports = new LinkedHashMap<>();
        for (int page = 1; page <= MAX_LIST_PAGES; page++) {
            byte[] body = researchClient.get()
                    .uri("/research/market_info_list.naver?page={page}", page)
                    .retrieve()
                    .body(byte[].class);
            if (body == null) break;
            List<MarketReportItem> pageReports = parseReportList(decodeHtml(body));
            if (pageReports.isEmpty()) break;
            pageReports.stream()
                    .filter(report -> !report.publishedAt().isBefore(cutoff))
                    .forEach(report -> reports.putIfAbsent(report.id(), report));
            LocalDate oldest = pageReports.stream()
                    .map(MarketReportItem::publishedAt)
                    .min(LocalDate::compareTo)
                    .orElse(LocalDate.MIN);
            if (oldest.isBefore(cutoff)) break;
        }
        return List.copyOf(reports.values());
    }

    List<MarketReportItem> parseReportList(String html) {
        List<MarketReportItem> reports = new ArrayList<>();
        Matcher rows = TABLE_ROW.matcher(html);
        while (rows.find()) {
            String row = rows.group(1);
            Matcher report = LIST_REPORT.matcher(row);
            Matcher date = LIST_DATE.matcher(row);
            if (!report.find() || !date.find()) continue;
            Matcher pdf = PDF_URL.matcher(row);
            reports.add(new MarketReportItem(
                    report.group(1),
                    cleanText(report.group(2)),
                    cleanText(report.group(3)),
                    LocalDate.parse(date.group(1), LIST_DATE_FORMAT),
                    pdf.find() ? URI.create(pdf.group()) : null
            ));
        }
        return reports;
    }

    private Optional<MarketResearchReport> toMarketReport(MarketReportItem item) {
        String detailPath = "/research/market_info_read.naver?nid=" + item.id() + "&page=1";
        try {
            byte[] body = researchClient.get().uri(detailPath).retrieve().body(byte[].class);
            String html = body == null ? "" : decodeHtml(body);
            List<String> summary = NaverReportSummaryParser.extract(html);
            String title = findText(DETAIL_TITLE, html).orElse(item.title());
            String searchable = title + ' ' + String.join(" ", summary);
            boolean kospi = KOSPI.matcher(searchable).find();
            boolean kosdaq = KOSDAQ.matcher(searchable).find();
            if (!kospi && !kosdaq) return Optional.empty();
            String market = kospi && kosdaq ? "KOSPI·KOSDAQ" : kospi ? "KOSPI" : "KOSDAQ";
            URI sourceUrl = item.sourceUrl();
            if (sourceUrl == null) {
                Matcher pdf = PDF_URL.matcher(html);
                sourceUrl = pdf.find() ? URI.create(pdf.group()) : URI.create(researchBaseUrl + detailPath);
            }
            return Optional.of(new MarketResearchReport(
                    item.id(),
                    market,
                    item.broker(),
                    title,
                    item.publishedAt().toString(),
                    summary,
                    sourceUrl.toString()
            ));
        } catch (RuntimeException exception) {
            log.warn("시장 리포트 상세 조회를 건너뜁니다: id={}, message={}", item.id(), exception.getMessage());
            return Optional.empty();
        }
    }

    private Optional<String> findText(Pattern pattern, String html) {
        Matcher matcher = pattern.matcher(html);
        return matcher.find() ? Optional.of(cleanText(matcher.group(1))) : Optional.empty();
    }

    private String cleanText(String value) {
        return HtmlUtils.htmlUnescape(value == null ? "" : value.replaceAll("<[^>]+>", " "))
                .replaceAll("\\s+", " ")
                .trim();
    }

    private String decodeHtml(byte[] body) {
        String utf8 = new String(body, Charset.forName("UTF-8"));
        String eucKr = new String(body, Charset.forName("EUC-KR"));
        return replacementCount(utf8) <= replacementCount(eucKr) ? utf8 : eucKr;
    }

    private long replacementCount(String value) {
        return value.chars().filter(character -> character == 0xfffd).count();
    }

    record MarketReportItem(String id, String title, String broker, LocalDate publishedAt, URI sourceUrl) {
    }

    private record ReportCache(List<MarketResearchReport> reports, Instant expiresAt) {
    }
}
