package com.pinet.feature.calendar.service;

import com.pinet.feature.calendar.domain.MarketEvent;
import com.pinet.feature.calendar.provider.KrxDisclosureEventProvider;
import com.pinet.feature.calendar.provider.KrxIrScheduleProvider;
import com.pinet.feature.calendar.provider.KrxListingEventProvider;
import com.pinet.feature.calendar.provider.NasdaqIpoCalendarProvider;
import com.pinet.feature.calendar.provider.NewsDerivedCompanyEventProvider;
import com.pinet.feature.calendar.provider.OpenDartCompanyEventProvider;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class MarketCalendarService {

    private static final Logger log = LoggerFactory.getLogger(MarketCalendarService.class);

    private final KrxIrScheduleProvider irScheduleProvider;
    private final KrxDisclosureEventProvider disclosureEventProvider;
    private final KrxListingEventProvider listingEventProvider;
    private final NasdaqIpoCalendarProvider nasdaqIpoCalendarProvider;
    private final NewsDerivedCompanyEventProvider newsDerivedCompanyEventProvider;
    private final OpenDartCompanyEventProvider openDartCompanyEventProvider;

    public MarketCalendarService(
            KrxIrScheduleProvider irScheduleProvider,
            KrxDisclosureEventProvider disclosureEventProvider,
            KrxListingEventProvider listingEventProvider,
            NasdaqIpoCalendarProvider nasdaqIpoCalendarProvider,
            NewsDerivedCompanyEventProvider newsDerivedCompanyEventProvider,
            OpenDartCompanyEventProvider openDartCompanyEventProvider
    ) {
        this.irScheduleProvider = irScheduleProvider;
        this.disclosureEventProvider = disclosureEventProvider;
        this.listingEventProvider = listingEventProvider;
        this.nasdaqIpoCalendarProvider = nasdaqIpoCalendarProvider;
        this.newsDerivedCompanyEventProvider = newsDerivedCompanyEventProvider;
        this.openDartCompanyEventProvider = openDartCompanyEventProvider;
    }

    public List<MarketEvent> getEvents(YearMonth month) {
        Map<String, MarketEvent> events = new LinkedHashMap<>();
        add(events, "KRX IR", () -> irScheduleProvider.getEvents(month));
        add(events, "KRX 중요 공시", () -> disclosureEventProvider.getEvents(month));
        add(events, "KRX 신규상장", () -> listingEventProvider.getEvents(month));
        add(events, "Nasdaq IPO", () -> nasdaqIpoCalendarProvider.getEvents(month));
        return sort(events);
    }

    public List<MarketEvent> getCompanyEvents(YearMonth month, String symbol, String stockName) {
        Map<String, MarketEvent> events = new LinkedHashMap<>();
        addCompany(events, "KRX IR", () -> irScheduleProvider.getEvents(month), symbol, stockName);
        addCompany(events, "KRX 중요 공시", () -> disclosureEventProvider.getEvents(month), symbol, stockName);
        addCompany(events, "KRX 신규상장", () -> listingEventProvider.getEvents(month), symbol, stockName);
        addSupplementalCompany(events, "OpenDART", () -> openDartCompanyEventProvider.getEvents(month, symbol, stockName));
        addNewsCompany(events, () -> newsDerivedCompanyEventProvider.getEvents(month, symbol, stockName));
        return sort(events);
    }

    private List<MarketEvent> sort(Map<String, MarketEvent> events) {
        return events.values().stream()
                .sorted((left, right) -> {
                    int dateOrder = left.date().compareTo(right.date());
                    if (dateOrder != 0) return dateOrder;
                    int timeOrder = nullSafe(left.time()).compareTo(nullSafe(right.time()));
                    if (timeOrder != 0) return timeOrder;
                    return left.stockName().compareTo(right.stockName());
                })
                .toList();
    }

    private void addCompany(Map<String, MarketEvent> target, String source, Supplier<List<MarketEvent>> loader, String symbol, String stockName) {
        try {
            loader.get().stream()
                    .filter(event -> symbol.equals(event.symbol()) || stockName.equals(event.stockName()))
                    .forEach(event -> target.putIfAbsent(deduplicationKey(event), event));
        } catch (RuntimeException exception) {
            log.warn("{} 종목 일정 조회에 실패해 다른 원천 일정만 제공합니다: {}", source, exception.getMessage());
        }
    }

    private void add(Map<String, MarketEvent> target, String source, Supplier<List<MarketEvent>> loader) {
        try {
            loader.get().forEach(event -> target.putIfAbsent(deduplicationKey(event), event));
        } catch (RuntimeException exception) {
            log.warn("{} 일정 조회에 실패해 다른 원천 일정만 제공합니다: {}", source, exception.getMessage());
        }
    }

    private void addNewsCompany(Map<String, MarketEvent> target, Supplier<List<MarketEvent>> loader) {
        addSupplementalCompany(target, "관련 뉴스", loader);
    }

    private void addSupplementalCompany(Map<String, MarketEvent> target, String source, Supplier<List<MarketEvent>> loader) {
        try {
            loader.get().stream()
                    .filter(candidate -> target.values().stream().noneMatch(official -> sameSchedule(official, candidate)))
                    .forEach(event -> target.putIfAbsent(deduplicationKey(event), event));
        } catch (RuntimeException exception) {
            log.warn("{} 종목 일정 조회에 실패해 다른 원천 일정만 제공합니다: {}", source, exception.getMessage());
        }
    }

    private boolean sameSchedule(MarketEvent left, MarketEvent right) {
        return left.date().equals(right.date())
                && left.eventType().equals(right.eventType())
                && (nullSafe(left.symbol()).equals(nullSafe(right.symbol())) || left.stockName().equals(right.stockName()));
    }

    private String deduplicationKey(MarketEvent event) {
        return event.stockName() + '|' + event.date() + '|' + event.eventType() + '|' + event.title();
    }

    private String nullSafe(String value) {
        return value == null ? "" : value;
    }
}
