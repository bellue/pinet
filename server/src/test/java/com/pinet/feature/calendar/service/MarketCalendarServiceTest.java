package com.pinet.feature.calendar.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.pinet.feature.calendar.domain.MarketEvent;
import com.pinet.feature.calendar.provider.KrxDisclosureEventProvider;
import com.pinet.feature.calendar.provider.KrxIrScheduleProvider;
import com.pinet.feature.calendar.provider.KrxListingEventProvider;
import com.pinet.feature.calendar.provider.NasdaqIpoCalendarProvider;
import com.pinet.feature.calendar.provider.NewsDerivedCompanyEventProvider;
import com.pinet.feature.calendar.provider.OpenDartCompanyEventProvider;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;

class MarketCalendarServiceTest {

    @Test
    void keepsOtherSourcesWhenOneSourceFails() {
        KrxIrScheduleProvider ir = mock(KrxIrScheduleProvider.class);
        KrxDisclosureEventProvider disclosures = mock(KrxDisclosureEventProvider.class);
        KrxListingEventProvider listings = mock(KrxListingEventProvider.class);
        NasdaqIpoCalendarProvider nasdaq = mock(NasdaqIpoCalendarProvider.class);
        NewsDerivedCompanyEventProvider news = mock(NewsDerivedCompanyEventProvider.class);
        OpenDartCompanyEventProvider openDart = mock(OpenDartCompanyEventProvider.class);
        YearMonth month = YearMonth.of(2026, 7);
        when(ir.getEvents(month)).thenReturn(List.of(event("ir", "IR", LocalDate.of(2026, 7, 12))));
        when(disclosures.getEvents(month)).thenThrow(new IllegalStateException("temporary failure"));
        when(listings.getEvents(month)).thenReturn(List.of(event("listing", "LISTING", LocalDate.of(2026, 7, 10))));
        when(nasdaq.getEvents(month)).thenReturn(List.of());

        List<MarketEvent> events = new MarketCalendarService(ir, disclosures, listings, nasdaq, news, openDart).getEvents(month);

        assertThat(events).extracting(MarketEvent::id).containsExactly("listing", "ir");
    }

    @Test
    void companyCalendarSkipsNasdaqAndKeepsOnlyRequestedStock() {
        KrxIrScheduleProvider ir = mock(KrxIrScheduleProvider.class);
        KrxDisclosureEventProvider disclosures = mock(KrxDisclosureEventProvider.class);
        KrxListingEventProvider listings = mock(KrxListingEventProvider.class);
        NasdaqIpoCalendarProvider nasdaq = mock(NasdaqIpoCalendarProvider.class);
        NewsDerivedCompanyEventProvider news = mock(NewsDerivedCompanyEventProvider.class);
        OpenDartCompanyEventProvider openDart = mock(OpenDartCompanyEventProvider.class);
        YearMonth month = YearMonth.of(2026, 7);
        when(ir.getEvents(month)).thenReturn(List.of(
                companyEvent("samsung", "005930", "삼성전자"),
                companyEvent("sk", "000660", "SK하이닉스")
        ));
        when(disclosures.getEvents(month)).thenReturn(List.of());
        when(listings.getEvents(month)).thenReturn(List.of());
        when(openDart.getEvents(month, "005930", "삼성전자")).thenReturn(List.of());
        when(news.getEvents(month, "005930", "삼성전자")).thenReturn(List.of());

        List<MarketEvent> events = new MarketCalendarService(ir, disclosures, listings, nasdaq, news, openDart)
                .getCompanyEvents(month, "005930", "삼성전자");

        assertThat(events).extracting(MarketEvent::id).containsExactly("samsung");
        verifyNoInteractions(nasdaq);
    }

    @Test
    void officialScheduleWinsAndNewsAddsMissingEventType() {
        KrxIrScheduleProvider ir = mock(KrxIrScheduleProvider.class);
        KrxDisclosureEventProvider disclosures = mock(KrxDisclosureEventProvider.class);
        KrxListingEventProvider listings = mock(KrxListingEventProvider.class);
        NasdaqIpoCalendarProvider nasdaq = mock(NasdaqIpoCalendarProvider.class);
        NewsDerivedCompanyEventProvider news = mock(NewsDerivedCompanyEventProvider.class);
        OpenDartCompanyEventProvider openDart = mock(OpenDartCompanyEventProvider.class);
        YearMonth month = YearMonth.of(2026, 7);
        MarketEvent official = typedCompanyEvent("official", "EARNINGS", LocalDate.of(2026, 7, 30));
        MarketEvent duplicate = typedCompanyEvent("news-duplicate", "EARNINGS", LocalDate.of(2026, 7, 30));
        MarketEvent clinical = typedCompanyEvent("news-clinical", "CLINICAL", LocalDate.of(2026, 7, 31));
        when(ir.getEvents(month)).thenReturn(List.of());
        when(disclosures.getEvents(month)).thenReturn(List.of(official));
        when(listings.getEvents(month)).thenReturn(List.of());
        when(openDart.getEvents(month, "005930", "삼성전자")).thenReturn(List.of(duplicate));
        when(news.getEvents(month, "005930", "삼성전자")).thenReturn(List.of(duplicate, clinical));

        List<MarketEvent> events = new MarketCalendarService(ir, disclosures, listings, nasdaq, news, openDart)
                .getCompanyEvents(month, "005930", "삼성전자");

        assertThat(events).extracting(MarketEvent::id).containsExactly("official", "news-clinical");
    }

    private MarketEvent event(String id, String type, LocalDate date) {
        return new MarketEvent(id, null, id, "KRX", type, id, null, date, null, "source", "https://example.com");
    }

    private MarketEvent companyEvent(String id, String symbol, String stockName) {
        return new MarketEvent(id, symbol, stockName, "KRX", "IR", id, null, LocalDate.of(2026, 7, 30), null, "source", "https://example.com");
    }

    private MarketEvent typedCompanyEvent(String id, String type, LocalDate date) {
        return new MarketEvent(id, "005930", "삼성전자", "KRX", type, id, null, date, null, "source", "https://example.com");
    }
}
