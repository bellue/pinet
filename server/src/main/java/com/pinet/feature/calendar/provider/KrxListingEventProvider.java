package com.pinet.feature.calendar.provider;

import com.pinet.config.KrxKindProperties;
import com.pinet.feature.calendar.domain.MarketEvent;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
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
public class KrxListingEventProvider {

    private static final Duration CACHE_DURATION = Duration.ofMinutes(30);
    private static final int PAGE_SIZE = 100;
    private static final int MAX_PAGES = 20;
    private static final Pattern TABLE_ROW = Pattern.compile("<tr[^>]*onclick=['\"]fnDetailView\\('([^']+)'[^>]*>([\\s\\S]*?)</tr>", Pattern.CASE_INSENSITIVE);
    private static final Pattern TABLE_CELL = Pattern.compile("<td[^>]*>([\\s\\S]*?)</td>", Pattern.CASE_INSENSITIVE);
    private static final Pattern COMPANY = Pattern.compile("title=['\"]([^'\"]+)['\"]", Pattern.CASE_INSENSITIVE);
    private static final Pattern MARKET = Pattern.compile("<img[^>]*alt=['\"]([^'\"]+)['\"]", Pattern.CASE_INSENSITIVE);

    private final RestClient restClient;
    private final String baseUrl;
    private final Map<YearMonth, ScheduleCache> cache = new LinkedHashMap<>();

    @Autowired
    public KrxListingEventProvider(KrxKindProperties properties) {
        this(RestClient.builder().baseUrl(properties.baseUrl()).build(), properties.baseUrl());
    }

    KrxListingEventProvider(RestClient restClient, String baseUrl) {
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
        List<MarketEvent> events = new ArrayList<>();
        for (int page = 1; page <= MAX_PAGES; page++) {
            List<MarketEvent> pageEvents = parseEvents(fetchPage(month, page));
            events.addAll(pageEvents);
            if (pageEvents.size() < PAGE_SIZE) break;
        }
        return List.copyOf(events);
    }

    private String fetchPage(YearMonth month, int page) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("method", "searchListingTypeSub");
        form.add("forward", "listingtype_sub");
        form.add("fromDate", month.atDay(1).toString());
        form.add("toDate", month.atEndOfMonth().toString());
        form.add("currentPageSize", String.valueOf(PAGE_SIZE));
        form.add("pageIndex", String.valueOf(page));
        form.add("listTypeArrStr", "01|02|03|04|05|");
        form.add("secuGrpArrStr", "0|ST|FS|MF|SC|RT|IF|DR|");
        byte[] body = restClient.post()
                .uri("/listinvstg/listingcompany.do")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(byte[].class);
        return body == null ? "" : new String(body, StandardCharsets.UTF_8);
    }

    List<MarketEvent> parseEvents(String html) {
        List<MarketEvent> events = new ArrayList<>();
        Matcher rows = TABLE_ROW.matcher(html);
        while (rows.find()) {
            List<String> cells = cells(rows.group(2));
            if (cells.size() < 4) continue;
            Matcher company = COMPANY.matcher(cells.getFirst());
            if (!company.find()) continue;

            LocalDate date;
            try {
                date = LocalDate.parse(cleanText(cells.get(1)));
            } catch (RuntimeException exception) {
                continue;
            }

            Matcher market = MARKET.matcher(cells.getFirst());
            String shortCode = rows.group(1);
            String symbol = shortCode.matches("[0-9]{5}") ? shortCode + "0" : null;
            String listingType = cleanText(cells.get(2));
            String securityType = cleanText(cells.get(3));
            String title = listingType + (securityType.isBlank() ? "" : " · " + securityType);
            events.add(new MarketEvent(
                    "krx-listing-" + shortCode + '-' + date + '-' + Math.abs(title.hashCode()),
                    symbol,
                    cleanText(company.group(1)),
                    market.find() ? cleanText(market.group(1)) : "KRX",
                    "LISTING",
                    title,
                    null,
                    date,
                    null,
                    "KRX KIND 상장",
                    baseUrl + "/listinvstg/listingcompany.do?method=searchListingTypeMain"
            ));
        }
        return events;
    }

    private List<String> cells(String row) {
        List<String> values = new ArrayList<>();
        Matcher cells = TABLE_CELL.matcher(row);
        while (cells.find()) values.add(cells.group(1));
        return values;
    }

    private String cleanText(String value) {
        return HtmlUtils.htmlUnescape(value == null ? "" : value.replaceAll("<[^>]+>", " "))
                .replaceAll("\\s+", " ")
                .trim();
    }

    private record ScheduleCache(List<MarketEvent> events, Instant expiresAt) {
    }
}
