package com.pinet.feature.calendar.controller;

import com.pinet.common.validation.MarketInput;
import com.pinet.feature.calendar.domain.MarketEvent;
import com.pinet.feature.calendar.service.MarketCalendarService;
import java.time.YearMonth;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/calendar")
public class MarketCalendarController {

    private final MarketCalendarService service;

    public MarketCalendarController(MarketCalendarService service) {
        this.service = service;
    }

    @GetMapping("/events")
    public List<MarketEvent> getEvents(
            @RequestParam int year,
            @RequestParam int month,
            @RequestParam(required = false) String symbol,
            @RequestParam(required = false) String stockName
    ) {
        YearMonth target = MarketInput.yearMonth(year, month);
        String normalizedSymbol = MarketInput.optionalDomesticSymbol(symbol);
        String normalizedName = stockName == null ? "" : stockName.trim();
        if (!normalizedSymbol.isBlank() || !normalizedName.isBlank()) {
            return service.getCompanyEvents(target, normalizedSymbol, normalizedName);
        }
        return service.getEvents(target);
    }
}
