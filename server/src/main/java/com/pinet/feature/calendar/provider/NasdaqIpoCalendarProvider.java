package com.pinet.feature.calendar.provider;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.pinet.config.NasdaqProperties;
import com.pinet.feature.calendar.domain.MarketEvent;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class NasdaqIpoCalendarProvider {

    private static final Duration CACHE_DURATION = Duration.ofMinutes(30);
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("M/d/yyyy");
    private static final String SOURCE_URL = "https://www.nasdaq.com/market-activity/ipos";

    private final RestClient restClient;
    private final Map<YearMonth, ScheduleCache> cache = new LinkedHashMap<>();

    @Autowired
    public NasdaqIpoCalendarProvider(NasdaqProperties properties) {
        this(RestClient.builder().baseUrl(properties.baseUrl()).build());
    }

    NasdaqIpoCalendarProvider(RestClient restClient) {
        this.restClient = restClient;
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
        NasdaqResponse response = restClient.get()
                .uri(uriBuilder -> uriBuilder.path("/api/ipo/calendar").queryParam("date", month.toString()).build())
                .header(HttpHeaders.USER_AGENT, "Mozilla/5.0")
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(NasdaqResponse.class);
        if (response == null || response.data() == null) return List.of();

        Map<String, MarketEvent> events = new LinkedHashMap<>();
        addRows(events, response.data().priced(), false, month);
        addRows(events, response.data().upcoming() == null ? null : response.data().upcoming().upcomingTable(), true, month);
        return List.copyOf(events.values());
    }

    private void addRows(Map<String, MarketEvent> events, IpoTable table, boolean upcoming, YearMonth month) {
        if (table == null || table.rows() == null) return;
        for (IpoRow row : table.rows()) {
            LocalDate date = parseDate(upcoming ? row.expectedPriceDate() : row.pricedDate());
            if (date == null || !YearMonth.from(date).equals(month)) continue;
            String company = clean(row.companyName());
            String symbol = clean(row.proposedTickerSymbol());
            if (company.isBlank()) continue;
            String id = clean(row.dealID());
            if (id.isBlank()) id = symbol + '-' + date;
            MarketEvent event = new MarketEvent(
                    "nasdaq-ipo-" + id,
                    symbol.isBlank() ? null : symbol,
                    company,
                    clean(row.proposedExchange()).isBlank() ? "미국" : clean(row.proposedExchange()),
                    "LISTING",
                    upcoming ? "미국 IPO/ADR 상장 예정" : "미국 IPO/ADR 상장",
                    null,
                    date,
                    null,
                    "Nasdaq IPO Calendar",
                    SOURCE_URL
            );
            events.putIfAbsent(event.id(), event);
        }
    }

    private LocalDate parseDate(String value) {
        try {
            return LocalDate.parse(clean(value), DATE_FORMAT);
        } catch (DateTimeParseException exception) {
            return null;
        }
    }

    private String clean(String value) {
        return value == null || "N/A".equalsIgnoreCase(value.trim()) ? "" : value.trim();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record NasdaqResponse(NasdaqData data) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record NasdaqData(IpoTable priced, UpcomingSection upcoming) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record UpcomingSection(IpoTable upcomingTable) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record IpoTable(List<IpoRow> rows) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record IpoRow(
            String dealID,
            String proposedTickerSymbol,
            String companyName,
            String proposedExchange,
            String expectedPriceDate,
            String pricedDate
    ) {
    }

    private record ScheduleCache(List<MarketEvent> events, Instant expiresAt) {
    }
}
