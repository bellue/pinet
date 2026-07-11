package com.pinet.feature.calendar.controller;

import com.pinet.feature.calendar.domain.MacroEvent;
import com.pinet.feature.calendar.provider.TradingViewMacroCalendarProvider;
import java.time.DateTimeException;
import java.time.YearMonth;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/calendar")
public class MacroCalendarController {

    private final TradingViewMacroCalendarProvider provider;

    public MacroCalendarController(TradingViewMacroCalendarProvider provider) {
        this.provider = provider;
    }

    @GetMapping("/macro-events")
    public List<MacroEvent> getEvents(@RequestParam int year, @RequestParam int month) {
        if (year < 1999 || year > 2100) throw new IllegalArgumentException("조회 연도가 올바르지 않습니다.");
        try {
            return provider.getEvents(YearMonth.of(year, month));
        } catch (DateTimeException exception) {
            throw new IllegalArgumentException("조회 월이 올바르지 않습니다.");
        }
    }
}
