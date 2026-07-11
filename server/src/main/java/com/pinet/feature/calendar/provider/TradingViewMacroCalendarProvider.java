package com.pinet.feature.calendar.provider;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.pinet.config.TradingViewProperties;
import com.pinet.feature.calendar.domain.MacroEvent;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class TradingViewMacroCalendarProvider {

    private static final Duration CACHE_DURATION = Duration.ofMinutes(30);
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm");
    private static final String CALENDAR_URL = "https://www.tradingview.com/markets/stocks-usa/economic-calendar/";

    private final RestClient restClient;
    private final Map<YearMonth, ScheduleCache> cache = new LinkedHashMap<>();

    @Autowired
    public TradingViewMacroCalendarProvider(TradingViewProperties properties) {
        this(RestClient.builder().baseUrl(properties.economicCalendarBaseUrl()).build());
    }

    TradingViewMacroCalendarProvider(RestClient restClient) {
        this.restClient = restClient;
    }

    public List<MacroEvent> getEvents(YearMonth month) {
        synchronized (cache) {
            ScheduleCache current = cache.get(month);
            if (current != null && current.expiresAt().isAfter(Instant.now())) return current.events();
        }
        List<MacroEvent> events = loadEvents(month);
        synchronized (cache) {
            cache.put(month, new ScheduleCache(events, Instant.now().plus(CACHE_DURATION)));
        }
        return events;
    }

    private List<MacroEvent> loadEvents(YearMonth month) {
        CalendarResponse response = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/events")
                        .queryParam("from", month.atDay(1) + "T00:00:00.000Z")
                        .queryParam("to", month.plusMonths(1).atDay(1) + "T00:00:00.000Z")
                        .queryParam("countries", "US,KR")
                        .build())
                .header(HttpHeaders.ORIGIN, "https://www.tradingview.com")
                .header(HttpHeaders.USER_AGENT, "Mozilla/5.0")
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(CalendarResponse.class);
        if (response == null || response.result() == null) return List.of();

        Map<String, MacroEvent> uniqueEvents = new LinkedHashMap<>();
        response.result().stream()
                .filter(this::isMajor)
                .map(this::toEvent)
                .filter(event -> YearMonth.from(event.date()).equals(month))
                .forEach(event -> uniqueEvents.merge(
                        event.country() + '|' + event.date() + '|' + event.time() + '|' + event.title(),
                        event,
                        (current, candidate) -> candidate.importance() > current.importance() ? candidate : current
                ));
        return uniqueEvents.values().stream()
                .sorted((left, right) -> {
                    int dateOrder = left.date().compareTo(right.date());
                    if (dateOrder != 0) return dateOrder;
                    return left.time().compareTo(right.time());
                })
                .toList();
    }

    private boolean isMajor(CalendarRow row) {
        if (row.importance() == null || row.importance() < 0) return false;
        if (row.importance() > 0) return true;
        String lower = clean(row.title()).toLowerCase(Locale.ROOT);
        return lower.matches(".*(non.?farm|unemployment|jobless|jolts|adp employment|inflation|cpi|pce|producer price|ppi|interest rate|fomc|fed.*speech|bok.*speech|pmi|gdp|retail sales|industrial production|consumer confidence|consumer sentiment|exports|imports|balance of trade|durable goods|housing starts|building permits|home sales|factory orders).*" );
    }

    private MacroEvent toEvent(CalendarRow row) {
        ZonedDateTime dateTime = OffsetDateTime.parse(row.date()).atZoneSameInstant(SEOUL);
        String originalTitle = clean(row.title());
        return new MacroEvent(
                "macro-" + row.id(),
                "KR".equals(row.country()) ? "한국" : "미국",
                row.importance() > 0 ? 5 : 3,
                translateTitle(originalTitle, row.country()),
                originalTitle,
                dateTime.toLocalDate(),
                dateTime.format(TIME_FORMAT),
                formatValue(row.actual(), row.unit(), row.scale()),
                formatValue(row.forecast(), row.unit(), row.scale()),
                formatValue(row.previous(), row.unit(), row.scale()),
                investmentPoint(originalTitle, row.country()),
                clean(row.source()).isBlank() ? "TradingView Economic Calendar" : clean(row.source()),
                clean(row.sourceUrl()).isBlank() ? CALENDAR_URL : clean(row.sourceUrl())
        );
    }

    private String translateTitle(String title, String country) {
        String lower = title.toLowerCase(Locale.ROOT);
        String prefix = "KR".equals(country) ? "한국 " : "미국 ";
        if (lower.contains("non farm payroll") || lower.contains("nonfarm payroll")) return prefix + "비농업 고용지표(NFP)";
        if (lower.contains("unemployment rate")) return prefix + "실업률";
        if (lower.contains("jobless claims")) return prefix + "신규 실업수당 청구건수";
        if (lower.contains("jolts")) return prefix + "JOLTS 구인건수";
        if (lower.contains("adp employment")) return prefix + "ADP 민간고용";
        if (lower.contains("core pce")) return prefix + "근원 PCE 물가지수";
        if (lower.contains("pce price")) return prefix + "PCE 물가지수";
        if (lower.contains("core inflation") || lower.contains("core cpi")) return prefix + "근원 소비자물가지수(CPI)";
        if (lower.contains("inflation rate") || lower.equals("cpi") || lower.contains("consumer price")) return prefix + "소비자물가지수(CPI)";
        if (lower.contains("producer price") || lower.contains("ppi")) return prefix + "생산자물가지수(PPI)";
        if (lower.contains("interest rate decision")) return "KR".equals(country) ? "한국은행 기준금리 결정" : "미국 FOMC 기준금리 결정";
        if (lower.contains("fomc minutes")) return "미국 FOMC 의사록 공개";
        if (lower.contains("fed") && lower.contains("speech")) return "미국 연준 인사 연설";
        if (lower.contains("bok") && lower.contains("speech")) return "한국은행 총재 연설";
        if (lower.contains("ism manufacturing")) return "미국 ISM 제조업 PMI";
        if (lower.contains("ism services") || lower.contains("ism non-manufacturing")) return "미국 ISM 서비스업 PMI";
        if (lower.contains("manufacturing pmi")) return prefix + "제조업 PMI";
        if (lower.contains("services pmi")) return prefix + "서비스업 PMI";
        if (lower.contains("gdp")) return prefix + "국내총생산(GDP)";
        if (lower.contains("retail sales")) return prefix + "소매판매";
        if (lower.contains("industrial production")) return prefix + "산업생산";
        if (lower.contains("consumer confidence")) return prefix + "소비자신뢰지수";
        if (lower.contains("michigan consumer sentiment")) return "미국 미시간대 소비자심리지수";
        if (lower.contains("exports")) return "한국 수출 증가율";
        if (lower.contains("imports")) return "한국 수입 증가율";
        if (lower.contains("balance of trade")) return prefix + "무역수지";
        return prefix + title;
    }

    private String investmentPoint(String title, String country) {
        String lower = title.toLowerCase(Locale.ROOT);
        if (lower.matches(".*(non.?farm|unemployment|jobless|jolts|adp employment).*")) return "고용이 지나치게 강하면 금리인하 기대가 약해질 수 있고, 급격히 약하면 경기침체 우려가 커질 수 있습니다. 예상치와 임금 흐름을 함께 확인해 주세요.";
        if (lower.matches(".*(inflation|cpi|pce|producer price|ppi).*")) return "예상보다 높은 물가는 금리와 달러 상승 요인이며 성장주에 부담입니다. 둔화 시 금리인하 기대가 커질 수 있으나 수요 위축 여부도 함께 보셔야 합니다.";
        if (lower.matches(".*(interest rate|fomc|fed.*speech|bok.*speech).*")) return "금리 경로와 유동성 전망이 달러·원화, 장기채 금리, 성장주 밸류에이션에 직접 영향을 줍니다. 성명과 발언의 매파·비둘기파 변화를 확인해 주세요.";
        if (lower.matches(".*(pmi|gdp|industrial production).*")) return "경기 확장과 둔화의 방향을 가늠하는 지표입니다. 예상 하회가 누적되면 경기민감주와 반도체 수요 전망에 부담이 될 수 있습니다.";
        if (lower.matches(".*(exports|imports|balance of trade).*")) return "한국 수출과 반도체 업황, 원화 수급을 확인하는 핵심 선행지표입니다. 전년 대비 흐름과 무역수지 개선 여부를 함께 확인해 주세요.";
        if (lower.matches(".*(retail sales|consumer confidence|consumer sentiment).*")) return "소비 여력과 경기 연착륙 가능성을 보여줍니다. 강한 소비는 실적에 우호적이지만 금리인하 지연 요인이 될 수 있습니다.";
        return ("KR".equals(country) ? "국내" : "미국") + " 증시의 금리·환율·경기 기대에 영향을 줄 수 있는 일정입니다. 예상치 대비 결과와 시장 반응을 함께 확인해 주세요.";
    }

    private String formatValue(Object value, String unit, String scale) {
        if (value == null) return null;
        String suffix = clean(unit) + clean(scale);
        return value + suffix;
    }

    private String clean(String value) {
        return value == null ? "" : value.trim();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record CalendarResponse(String status, List<CalendarRow> result) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record CalendarRow(
            String id,
            String title,
            String country,
            Integer importance,
            String date,
            Object actual,
            Object forecast,
            Object previous,
            String unit,
            String scale,
            String source,
            @JsonProperty("source_url") String sourceUrl
    ) {
    }

    private record ScheduleCache(List<MacroEvent> events, Instant expiresAt) {
    }
}
