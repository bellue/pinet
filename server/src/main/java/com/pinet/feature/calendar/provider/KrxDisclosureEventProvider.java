package com.pinet.feature.calendar.provider;

import com.pinet.config.KrxKindProperties;
import com.pinet.feature.calendar.domain.MarketEvent;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.HtmlUtils;

@Component
public class KrxDisclosureEventProvider {

    private static final Duration CACHE_DURATION = Duration.ofMinutes(30);
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final int PAGE_SIZE = 100;
    private static final int MAX_PAGES = 20;
    private static final Pattern TABLE_ROW = Pattern.compile("<tr[^>]*>([\\s\\S]*?)</tr>", Pattern.CASE_INSENSITIVE);
    private static final Pattern DATE_TIME = Pattern.compile("class=['\"][^'\"]*txc[^'\"]*['\"][^>]*>\\s*(\\d{4}-\\d{2}-\\d{2})(?:\\s+(\\d{2}:\\d{2}))?", Pattern.CASE_INSENSITIVE);
    private static final Pattern MARKET = Pattern.compile("<img[^>]*alt=['\"]([^'\"]+)['\"]", Pattern.CASE_INSENSITIVE);
    private static final Pattern COMPANY = Pattern.compile("companysummary_open\\('([^']+)'\\)[^>]*title=['\"]([^'\"]+)['\"]", Pattern.CASE_INSENSITIVE);
    private static final Pattern DISCLOSURE = Pattern.compile("openDisclsViewer\\('([^']+)'[^)]*\\)[^>]*title=['\"]([^'\"]+)['\"]", Pattern.CASE_INSENSITIVE);
    private static final Pattern DOCUMENT_NUMBER = Pattern.compile("<option[^>]*value=['\"]([0-9]+)\\|[YN]['\"][^>]*selected", Pattern.CASE_INSENSITIVE);
    private static final Pattern DOCUMENT_PATH = Pattern.compile("parent\\.setPath\\('[^']*','([^']+)'", Pattern.CASE_INSENSITIVE);
    private static final Pattern EARNINGS_DATE = Pattern.compile("결산실적\\s*공시예정일[\\s\\S]{0,900}?(\\d{4}-\\d{2}-\\d{2})", Pattern.CASE_INSENSITIVE);
    private static final Pattern CLINICAL = Pattern.compile("임상|품목허가|FDA|IND|신약|바이오시밀러|학회|초록|탑라인|시험결과", Pattern.CASE_INSENSITIVE);

    private static final List<DisclosureQuery> QUERIES = List.of(
            new DisclosureQuery("03", "0205|", true),
            new DisclosureQuery("03", "0204|", false),
            new DisclosureQuery("01", "0113|0126|0143|0145|", false),
            new DisclosureQuery("01", "0109|0154|", false)
    );

    private final RestClient restClient;
    private final String baseUrl;
    private final Map<YearMonth, ScheduleCache> cache = new LinkedHashMap<>();
    private final Map<String, LocalDate> earningsDateCache = new LinkedHashMap<>();

    @Autowired
    public KrxDisclosureEventProvider(KrxKindProperties properties) {
        this(RestClient.builder().baseUrl(properties.baseUrl()).build(), properties.baseUrl());
    }

    KrxDisclosureEventProvider(RestClient restClient, String baseUrl) {
        this.restClient = restClient;
        this.baseUrl = baseUrl;
    }

    public List<MarketEvent> getEvents(YearMonth month) {
        synchronized (cache) {
            ScheduleCache current = cache.get(month);
            if (current != null && current.expiresAt().isAfter(Instant.now())) return current.events();
        }
        List<MarketEvent> events = loadEvents(month);
        synchronized (cache) {
            cache.put(month, new ScheduleCache(events, Instant.now().plus(CACHE_DURATION)));
        }
        return events;
    }

    private List<MarketEvent> loadEvents(YearMonth month) {
        LocalDate today = LocalDate.now(SEOUL);
        LocalDate searchEnd = month.atEndOfMonth().isAfter(today) ? today : month.atEndOfMonth();
        if (searchEnd.isBefore(month.atDay(1).minusMonths(3))) return List.of();

        Map<String, MarketEvent> events = new LinkedHashMap<>();
        for (DisclosureQuery query : QUERIES) {
            LocalDate searchStart = query.includePriorNotices() ? month.atDay(1).minusMonths(3) : month.atDay(1);
            if (searchStart.isAfter(searchEnd)) continue;
            for (DisclosureRow row : loadRows(query, searchStart, searchEnd)) {
                MarketEvent event = toEvent(row, month);
                if (event != null) events.putIfAbsent(event.id(), event);
            }
        }
        return List.copyOf(events.values());
    }

    private List<DisclosureRow> loadRows(DisclosureQuery query, LocalDate from, LocalDate to) {
        List<DisclosureRow> rows = new ArrayList<>();
        for (int page = 1; page <= MAX_PAGES; page++) {
            String html = fetchPage(query, from, to, page);
            List<DisclosureRow> pageRows = parseRows(html);
            rows.addAll(pageRows);
            if (pageRows.size() < PAGE_SIZE) break;
        }
        return rows;
    }

    private String fetchPage(DisclosureQuery query, LocalDate from, LocalDate to, int page) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("method", "searchDetailsSub");
        form.add("forward", "details_sub");
        form.add("fromDate", from.toString());
        form.add("toDate", to.toString());
        form.add("currentPageSize", String.valueOf(PAGE_SIZE));
        form.add("pageIndex", String.valueOf(page));
        form.add("orderMode", "1");
        form.add("orderStat", "D");
        for (String field : List.of("reportNm", "reportCd", "marketType", "business", "settlementMonth", "securities", "enterprise", "submitOblgNm", "repIsuSrtCd", "allRepIsuSrtCd", "searchCodeType")) {
            form.add(field, "");
        }
        form.add("pDisclosureType" + query.type(), query.codes());
        form.add("disclosureType" + query.type(), query.codes());
        byte[] body = restClient.post()
                .uri("/disclosure/details.do")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(byte[].class);
        return body == null ? "" : new String(body, StandardCharsets.UTF_8);
    }

    List<DisclosureRow> parseRows(String html) {
        List<DisclosureRow> disclosures = new ArrayList<>();
        Matcher rows = TABLE_ROW.matcher(html);
        while (rows.find()) {
            String row = rows.group(1);
            Matcher dateTime = DATE_TIME.matcher(row);
            Matcher company = COMPANY.matcher(row);
            Matcher disclosure = DISCLOSURE.matcher(row);
            Matcher market = MARKET.matcher(row);
            if (!dateTime.find() || !company.find() || !disclosure.find()) continue;
            disclosures.add(new DisclosureRow(
                    disclosure.group(1),
                    company.group(1),
                    cleanText(company.group(2)),
                    market.find() ? cleanText(market.group(1)) : "KRX",
                    cleanText(disclosure.group(2)),
                    LocalDate.parse(dateTime.group(1)),
                    dateTime.group(2)
            ));
        }
        return disclosures;
    }

    private MarketEvent toEvent(DisclosureRow row, YearMonth targetMonth) {
        String eventType = classify(row.title());
        if (eventType == null) return null;
        LocalDate eventDate = row.disclosedAt();
        String eventTime = row.disclosedTime();
        String title = row.title();

        if (row.title().replaceAll("\\s+", "").contains("결산실적공시예고")) {
            eventDate = resolveEarningsDate(row.id());
            eventTime = null;
            title = "결산실적 발표 예정";
        }
        if (eventDate == null || !YearMonth.from(eventDate).equals(targetMonth)) return null;

        String symbol = row.shortCode().matches("[0-9]{5}") ? row.shortCode() + "0" : null;
        return new MarketEvent(
                "krx-disclosure-" + row.id(),
                symbol,
                row.stockName(),
                row.market(),
                eventType,
                title,
                null,
                eventDate,
                eventTime,
                "KRX KIND 공시",
                baseUrl + "/common/disclsviewer.do?method=search&acptno=" + row.id()
        );
    }

    private String classify(String title) {
        String normalized = title.replaceAll("\\s+", "");
        if (normalized.contains("결산실적공시예고") || normalized.contains("잠정)실적") || normalized.contains("영업실적")) return "EARNINGS";
        if (CLINICAL.matcher(title).find()) return "CLINICAL";
        if (normalized.contains("배당")) return "DIVIDEND";
        if (normalized.contains("주주총회") || normalized.contains("주주명부")) return "SHAREHOLDER_MEETING";
        if (normalized.matches(".*(증자|감자|분할|병합|합병|소각).*")) return "CORPORATE_ACTION";
        return null;
    }

    private LocalDate resolveEarningsDate(String disclosureId) {
        synchronized (earningsDateCache) {
            if (earningsDateCache.containsKey(disclosureId)) return earningsDateCache.get(disclosureId);
        }
        try {
            String viewer = getText("/common/disclsviewer.do?method=search&acptno=" + disclosureId);
            Matcher documentNumber = DOCUMENT_NUMBER.matcher(viewer);
            if (!documentNumber.find()) return null;
            String pathInfo = getText("/common/disclsviewer.do?method=searchContents&docNo=" + documentNumber.group(1));
            Matcher documentPath = DOCUMENT_PATH.matcher(pathInfo);
            if (!documentPath.find()) return null;
            String document = getText(URI.create(documentPath.group(1)));
            Matcher date = EARNINGS_DATE.matcher(document);
            LocalDate resolved = date.find() ? LocalDate.parse(date.group(1)) : null;
            synchronized (earningsDateCache) {
                earningsDateCache.put(disclosureId, resolved);
            }
            return resolved;
        } catch (RuntimeException exception) {
            return null;
        }
    }

    private String getText(String path) {
        byte[] body = restClient.get().uri(path).retrieve().body(byte[].class);
        return body == null ? "" : new String(body, StandardCharsets.UTF_8);
    }

    private String getText(URI uri) {
        byte[] body = restClient.get().uri(uri).retrieve().body(byte[].class);
        return body == null ? "" : new String(body, StandardCharsets.UTF_8);
    }

    private String cleanText(String value) {
        return HtmlUtils.htmlUnescape(value == null ? "" : value.replaceAll("<[^>]+>", " "))
                .replaceAll("\\s+", " ")
                .trim();
    }

    record DisclosureRow(String id, String shortCode, String stockName, String market, String title, LocalDate disclosedAt, String disclosedTime) {
    }

    private record DisclosureQuery(String type, String codes, boolean includePriorNotices) {
    }

    private record ScheduleCache(List<MarketEvent> events, Instant expiresAt) {
    }
}
