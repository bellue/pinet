package com.pinet.feature.calendar.provider;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.pinet.common.exception.ExternalApiException;
import com.pinet.common.validation.MarketInput;
import com.pinet.config.OpenDartProperties;
import com.pinet.feature.calendar.domain.MarketEvent;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.HtmlUtils;

@Component
public class OpenDartCompanyEventProvider {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final Duration CORP_CODE_CACHE_DURATION = Duration.ofHours(24);
    private static final Duration DOCUMENT_CACHE_DURATION = Duration.ofMinutes(30);
    private static final DateTimeFormatter DART_DATE = DateTimeFormatter.BASIC_ISO_DATE;
    private static final int PAGE_SIZE = 100;
    private static final int MAX_PAGES = 10;
    private static final Pattern CORP_ROW = Pattern.compile("<list>([\\s\\S]*?)</list>", Pattern.CASE_INSENSITIVE);
    private static final Pattern LABELED_DATE = Pattern.compile(
            "(?:개최\\s*일시|개최\\s*예정일|공시\\s*예정일|발표\\s*예정일|주주총회\\s*일자|배당\\s*기준일|합병\\s*기일|분할\\s*기일|상장\\s*예정일|일시|예정일|기준일|기일|일자)[\\s:：\\-]{0,30}(20\\d{2})\\s*(?:년|[./-])\\s*(\\d{1,2})\\s*(?:월|[./-])\\s*(\\d{1,2})\\s*일?",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern CLOCK_TIME = Pattern.compile("(?<!\\d)([01]?\\d|2[0-3]):([0-5]\\d)(?!\\d)");
    private static final Pattern KOREAN_TIME = Pattern.compile("(오전|오후)?\\s*(\\d{1,2})시(?:\\s*(\\d{1,2})분(?!기))?");

    private final RestClient restClient;
    private final String apiKey;
    private final Clock clock;
    private final Map<String, DocumentCache> documentCache = new ConcurrentHashMap<>();
    private CorpCodeCache corpCodeCache;

    @Autowired
    public OpenDartCompanyEventProvider(OpenDartProperties properties) {
        this(RestClient.builder().baseUrl(properties.baseUrl()).build(), properties.apiKey(), Clock.system(SEOUL));
    }

    OpenDartCompanyEventProvider(RestClient restClient, String apiKey, Clock clock) {
        this.restClient = restClient;
        this.apiKey = clean(apiKey);
        this.clock = clock;
    }

    public List<MarketEvent> getEvents(YearMonth month, String symbol, String stockName) {
        if (apiKey.isBlank() || !MarketInput.isDomesticSymbol(symbol)) {
            return List.of();
        }
        String corpCode = corpCodes().get(symbol);
        if (corpCode == null) return List.of();

        Map<String, MarketEvent> events = new LinkedHashMap<>();
        for (DartDisclosure disclosure : disclosures(corpCode, month)) {
            String eventType = classify(disclosure.reportName());
            if (eventType == null) continue;
            LocalDate receivedDate = parseDartDate(disclosure.receivedDate());
            EventDate resolved = resolveEventDate(disclosure.receiptNumber(), month);
            LocalDate date = resolved == null ? fallbackDate(eventType, receivedDate, month) : resolved.date();
            if (date == null) continue;

            MarketEvent event = new MarketEvent(
                    "dart-" + disclosure.receiptNumber(),
                    symbol,
                    clean(disclosure.corpName()).isBlank() ? stockName : clean(disclosure.corpName()),
                    market(disclosure.corpClass()),
                    eventType,
                    clean(disclosure.reportName()),
                    null,
                    date,
                    resolved == null ? null : resolved.time(),
                    "OpenDART 공식 공시",
                    "https://dart.fss.or.kr/dsaf001/main.do?rcpNo=" + disclosure.receiptNumber()
            );
            events.putIfAbsent(date + "|" + eventType + "|" + event.title(), event);
        }
        return events.values().stream()
                .sorted(Comparator.comparing(MarketEvent::date).thenComparing(event -> nullSafe(event.time())))
                .toList();
    }

    private synchronized Map<String, String> corpCodes() {
        Instant now = Instant.now(clock);
        if (corpCodeCache != null && corpCodeCache.expiresAt().isAfter(now)) return corpCodeCache.codes();
        byte[] archive = restClient.get()
                .uri(uriBuilder -> uriBuilder.path("/api/corpCode.xml").queryParam("crtfc_key", apiKey).build())
                .retrieve()
                .body(byte[].class);
        String xml = unzip(archive);
        Map<String, String> codes = new LinkedHashMap<>();
        Matcher rows = CORP_ROW.matcher(xml);
        while (rows.find()) {
            String row = rows.group(1);
            String stockCode = field(row, "stock_code");
            String corpCode = field(row, "corp_code");
            if (MarketInput.isDomesticSymbol(stockCode) && corpCode.matches("[0-9]{8}")) {
                codes.put(stockCode, corpCode);
            }
        }
        if (codes.isEmpty()) throw new ExternalApiException("OpenDART 기업 고유번호 목록을 읽지 못했습니다.");
        corpCodeCache = new CorpCodeCache(Map.copyOf(codes), now.plus(CORP_CODE_CACHE_DURATION));
        return corpCodeCache.codes();
    }

    private List<DartDisclosure> disclosures(String corpCode, YearMonth month) {
        LocalDate today = LocalDate.now(clock);
        LocalDate end = month.atEndOfMonth().isBefore(today) ? month.atEndOfMonth() : today;
        LocalDate start = month.atDay(1).minusMonths(4);
        if (end.isBefore(start)) return List.of();

        List<DartDisclosure> rows = new ArrayList<>();
        for (int page = 1; page <= MAX_PAGES; page++) {
            int currentPage = page;
            DartListResponse response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/api/list.json")
                            .queryParam("crtfc_key", apiKey)
                            .queryParam("corp_code", corpCode)
                            .queryParam("bgn_de", start.format(DART_DATE))
                            .queryParam("end_de", end.format(DART_DATE))
                            .queryParam("last_reprt_at", "Y")
                            .queryParam("page_no", currentPage)
                            .queryParam("page_count", PAGE_SIZE)
                            .build())
                    .retrieve()
                    .body(DartListResponse.class);
            if (response == null || "013".equals(response.status())) break;
            if (!"000".equals(response.status())) throw new ExternalApiException("OpenDART 공시 조회 실패: " + response.message());
            if (response.list() != null) rows.addAll(response.list());
            int totalPages = response.totalPage() == null ? currentPage : response.totalPage();
            if (currentPage >= totalPages || response.list() == null || response.list().size() < PAGE_SIZE) break;
        }
        return rows;
    }

    private EventDate resolveEventDate(String receiptNumber, YearMonth month) {
        if (receiptNumber == null || receiptNumber.isBlank()) return null;
        String document = document(receiptNumber);
        Matcher matcher = LABELED_DATE.matcher(document);
        while (matcher.find()) {
            LocalDate date = safeDate(matcher.group(1), matcher.group(2), matcher.group(3));
            if (date != null && YearMonth.from(date).equals(month)) {
                String context = document.substring(matcher.end(), Math.min(document.length(), matcher.end() + 100));
                return new EventDate(date, findTime(context));
            }
        }
        return null;
    }

    private String document(String receiptNumber) {
        DocumentCache current = documentCache.get(receiptNumber);
        Instant now = Instant.now(clock);
        if (current != null && current.expiresAt().isAfter(now)) return current.text();
        byte[] archive = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/api/document.xml")
                        .queryParam("crtfc_key", apiKey)
                        .queryParam("rcept_no", receiptNumber)
                        .build())
                .retrieve()
                .body(byte[].class);
        String text = HtmlUtils.htmlUnescape(unzip(archive).replaceAll("<[^>]+>", " "))
                .replaceAll("\\s+", " ")
                .trim();
        documentCache.put(receiptNumber, new DocumentCache(text, now.plus(DOCUMENT_CACHE_DURATION)));
        return text;
    }

    private String classify(String reportName) {
        String normalized = clean(reportName).replaceAll("\\s+", "");
        if (normalized.matches(".*(결산실적공시예고|잠정실적|영업실적).*")) return "EARNINGS";
        if (normalized.matches(".*(임상|품목허가|FDA|IND|신약|시험결과).*")) return "CLINICAL";
        if (normalized.contains("배당")) return "DIVIDEND";
        if (normalized.matches(".*(주주총회|주주명부).*")) return "SHAREHOLDER_MEETING";
        if (normalized.matches(".*(해외증권시장.*상장|ADR.*상장|상장결정).*")) return "LISTING";
        if (normalized.matches(".*(유상증자|무상증자|감자|합병|분할|병합|소각|공개매수).*")) return "CORPORATE_ACTION";
        if (normalized.matches(".*(기업설명회|IR개최).*")) return "IR";
        return null;
    }

    private LocalDate fallbackDate(String eventType, LocalDate receivedDate, YearMonth month) {
        if ("IR".equals(eventType) || "EARNINGS".equals(eventType)) return null;
        return receivedDate != null && YearMonth.from(receivedDate).equals(month) ? receivedDate : null;
    }

    private String findTime(String text) {
        Matcher clockTime = CLOCK_TIME.matcher(text);
        if (clockTime.find()) return String.format("%02d:%02d", Integer.parseInt(clockTime.group(1)), Integer.parseInt(clockTime.group(2)));
        Matcher koreanTime = KOREAN_TIME.matcher(text);
        if (!koreanTime.find()) return null;
        int hour = Integer.parseInt(koreanTime.group(2));
        int minute = koreanTime.group(3) == null ? 0 : Integer.parseInt(koreanTime.group(3));
        if (hour > 12 || minute > 59) return null;
        if ("오후".equals(koreanTime.group(1)) && hour < 12) hour += 12;
        if ("오전".equals(koreanTime.group(1)) && hour == 12) hour = 0;
        return String.format("%02d:%02d", hour, minute);
    }

    private String unzip(byte[] body) {
        if (body == null || body.length == 0) throw new ExternalApiException("OpenDART 파일 응답이 비어 있습니다.");
        if (body[0] == '<') return new String(body, StandardCharsets.UTF_8);
        StringBuilder content = new StringBuilder();
        try (ZipInputStream input = new ZipInputStream(new ByteArrayInputStream(body), StandardCharsets.UTF_8)) {
            ZipEntry entry;
            while ((entry = input.getNextEntry()) != null) {
                if (!entry.isDirectory()) content.append(new String(input.readAllBytes(), StandardCharsets.UTF_8)).append('\n');
            }
        } catch (IOException exception) {
            throw new ExternalApiException("OpenDART 압축 파일을 읽지 못했습니다.", exception);
        }
        if (content.isEmpty()) throw new ExternalApiException("OpenDART 압축 파일에 문서가 없습니다.");
        return content.toString();
    }

    private String field(String row, String name) {
        Matcher matcher = Pattern.compile("<" + name + ">(.*?)</" + name + ">", Pattern.CASE_INSENSITIVE).matcher(row);
        return matcher.find() ? clean(matcher.group(1)) : "";
    }

    private LocalDate parseDartDate(String value) {
        try {
            return LocalDate.parse(clean(value), DART_DATE);
        } catch (DateTimeException exception) {
            return null;
        }
    }

    private LocalDate safeDate(String year, String month, String day) {
        try {
            return LocalDate.of(Integer.parseInt(year), Integer.parseInt(month), Integer.parseInt(day));
        } catch (DateTimeException | NumberFormatException exception) {
            return null;
        }
    }

    private String market(String corpClass) {
        return switch (nullSafe(corpClass)) {
            case "Y" -> "KOSPI";
            case "K" -> "KOSDAQ";
            case "N" -> "KONEX";
            default -> "KRX";
        };
    }

    private String clean(String value) {
        return value == null ? "" : value.trim();
    }

    private String nullSafe(String value) {
        return value == null ? "" : value;
    }

    private record CorpCodeCache(Map<String, String> codes, Instant expiresAt) {
    }

    private record DocumentCache(String text, Instant expiresAt) {
    }

    private record EventDate(LocalDate date, String time) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record DartListResponse(
            String status,
            String message,
            @JsonProperty("total_page") Integer totalPage,
            List<DartDisclosure> list
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record DartDisclosure(
            @JsonProperty("rcept_no") String receiptNumber,
            @JsonProperty("corp_cls") String corpClass,
            @JsonProperty("corp_name") String corpName,
            @JsonProperty("report_nm") String reportName,
            @JsonProperty("rcept_dt") String receivedDate
    ) {
    }
}
