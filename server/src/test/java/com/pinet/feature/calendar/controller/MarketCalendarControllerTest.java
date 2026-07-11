package com.pinet.feature.calendar.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.pinet.feature.calendar.domain.MarketEvent;
import com.pinet.feature.calendar.service.MarketCalendarService;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;

class MarketCalendarControllerTest {

    @Test
    void filtersCalendarByIndividualStock() {
        MarketCalendarService service = mock(MarketCalendarService.class);
        MarketCalendarController controller = new MarketCalendarController(service);
        when(service.getCompanyEvents(YearMonth.of(2026, 7), "005930", "삼성전자"))
                .thenReturn(List.of(event("1", "005930", "삼성전자")));

        List<MarketEvent> events = controller.getEvents(2026, 7, "005930", "삼성전자");

        assertThat(events).extracting(MarketEvent::stockName).containsExactly("삼성전자");
    }

    private MarketEvent event(String id, String symbol, String name) {
        return new MarketEvent(id, symbol, name, "유가증권", "EARNINGS", "실적 발표", null, LocalDate.of(2026, 7, 30), "10:00", "KRX KIND", "https://kind.krx.co.kr");
    }
}
