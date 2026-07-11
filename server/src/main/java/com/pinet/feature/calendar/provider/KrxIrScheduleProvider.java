package com.pinet.feature.calendar.provider;

import com.pinet.config.KrxKindProperties;
import com.pinet.feature.calendar.domain.MarketEvent;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.nio.charset.StandardCharsets;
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
public class KrxIrScheduleProvider {

    private static final Duration CACHE_DURATION = Duration.ofMinutes(30);
    private static final Pattern TABLE_ROW = Pattern.compile("<tr[^>]*>([\\s\\S]*?)</tr>", Pattern.CASE_INSENSITIVE);
    private static final Pattern TABLE_CELL = Pattern.compile("<td[^>]*>([\\s\\S]*?)</td>", Pattern.CASE_INSENSITIVE);
    private static final Pattern MARKET = Pattern.compile("<img[^>]*alt=['\"]([^'\"]+)['\"]", Pattern.CASE_INSENSITIVE);
    private static final Pattern COMPANY = Pattern.compile(
            "title=['\"]([^'\"]+)['\"][^>]*onclick=['\"]companysummary_open\\('([^']+)'\\)",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DETAIL = Pattern.compile(
            "title=['\"]([^'\"]+)['\"][^>]*onclick=['\"]fnDetailView\\('([0-9]+)'\\)",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern HANGUL = Pattern.compile("[가-힣]");

    private final RestClient restClient;
    private final String baseUrl;
    private final Map<YearMonth, ScheduleCache> cache = new LinkedHashMap<>();

    @Autowired
    public KrxIrScheduleProvider(KrxKindProperties properties) {
        this(RestClient.builder().baseUrl(properties.baseUrl()).build(), properties.baseUrl());
    }

    KrxIrScheduleProvider(RestClient restClient, String baseUrl) {
        this.restClient = restClient;
        this.baseUrl = baseUrl;
    }

    public List<MarketEvent> getEvents(YearMonth month) {
        synchronized (cache) {
            ScheduleCache current = cache.get(month);
            if (current != null && current.expiresAt().isAfter(Instant.now())) {
                return current.events();
            }
        }

        List<MarketEvent> events = loadEvents(month);
        synchronized (cache) {
            cache.put(month, new ScheduleCache(events, Instant.now().plus(CACHE_DURATION)));
        }
        return events;
    }

    private List<MarketEvent> loadEvents(YearMonth month) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("method", "searchIRScheduleSub");
        form.add("forward", "searchirschedule_sub");
        form.add("fromDate", month.atDay(1).toString());
        form.add("toDate", month.atEndOfMonth().toString());
        form.add("searchFromDate", month.atDay(1).toString());
        form.add("searchToDate", month.atEndOfMonth().toString());
        form.add("pageIndex", "1");
        form.add("currentPageSize", "3000");
        form.add("orderMode", "4");
        form.add("orderStat", "D");

        byte[] body = restClient.post()
                .uri("/corpgeneral/irschedule.do")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(byte[].class);
        return body == null ? List.of() : parseEvents(new String(body, StandardCharsets.UTF_8));
    }

    List<MarketEvent> parseEvents(String html) {
        Map<String, MarketEvent> uniqueEvents = new LinkedHashMap<>();
        Matcher rows = TABLE_ROW.matcher(html);
        while (rows.find()) {
            List<String> cells = cells(rows.group(1));
            if (cells.size() < 6) continue;

            Matcher company = COMPANY.matcher(cells.get(1));
            Matcher detail = DETAIL.matcher(cells.get(2));
            Matcher market = MARKET.matcher(cells.get(1));
            if (!company.find() || !detail.find()) continue;

            LocalDate date;
            try {
                date = LocalDate.parse(cleanText(cells.get(4)));
            } catch (RuntimeException exception) {
                continue;
            }

            String stockName = cleanText(company.group(1));
            String shortCode = company.group(2);
            String symbol = shortCode.matches("[0-9]{5}") ? shortCode + "0" : null;
            String title = cleanText(detail.group(1));
            String location = emptyToNull(cleanText(cells.get(3)));
            String time = emptyToNull(cleanText(cells.get(5)));
            MarketEvent event = new MarketEvent(
                    detail.group(2),
                    symbol,
                    stockName,
                    market.find() ? cleanText(market.group(1)) : "KRX",
                    "IR",
                    title,
                    "-".equals(location) ? null : location,
                    date,
                    time,
                    "KRX KIND",
                    baseUrl + "/corpgeneral/irschedule.do?method=searchIRSchedulePopup&irSeq=" + detail.group(2)
            );
            String key = stockName + '|' + date + '|' + time;
            uniqueEvents.merge(key, event, this::preferKoreanEvent);
        }
        return uniqueEvents.values().stream()
                .sorted((left, right) -> {
                    int dateOrder = left.date().compareTo(right.date());
                    if (dateOrder != 0) return dateOrder;
                    return nullSafe(left.time()).compareTo(nullSafe(right.time()));
                })
                .toList();
    }

    private List<String> cells(String row) {
        List<String> values = new ArrayList<>();
        Matcher cells = TABLE_CELL.matcher(row);
        while (cells.find()) values.add(cells.group(1));
        return values;
    }

    private MarketEvent preferKoreanEvent(MarketEvent current, MarketEvent candidate) {
        if (!HANGUL.matcher(current.title()).find() && HANGUL.matcher(candidate.title()).find()) {
            return candidate;
        }
        return current;
    }

    private String cleanText(String value) {
        return HtmlUtils.htmlUnescape(value == null ? "" : value.replaceAll("<[^>]+>", " "))
                .replaceAll("\\s+", " ")
                .trim();
    }

    private String emptyToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private String nullSafe(String value) {
        return value == null ? "" : value;
    }

    private record ScheduleCache(List<MarketEvent> events, Instant expiresAt) {
    }
}
