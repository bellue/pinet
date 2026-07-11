package com.pinet.feature.calendar.controller;

import com.pinet.feature.calendar.domain.MarketEvent;
import com.pinet.feature.calendar.service.MarketCalendarService;
import java.time.DateTimeException;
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
        if (year < 1999 || year > 2100) {
            throw new IllegalArgumentException("조회 연도가 올바르지 않습니다.");
        }
        if (symbol != null && !symbol.isBlank() && !symbol.trim().matches("[0-9]{6}")) {
            throw new IllegalArgumentException("종목코드는 6자리 숫자여야 합니다.");
        }

        YearMonth target;
        try {
            target = YearMonth.of(year, month);
        } catch (DateTimeException exception) {
            throw new IllegalArgumentException("조회 월이 올바르지 않습니다.");
        }

        String normalizedSymbol = symbol == null ? "" : symbol.trim();
        String normalizedName = stockName == null ? "" : stockName.trim();
        if (!normalizedSymbol.isBlank() || !normalizedName.isBlank()) {
            return service.getCompanyEvents(target, normalizedSymbol, normalizedName);
        }
        return service.getEvents(target);
    }

}
