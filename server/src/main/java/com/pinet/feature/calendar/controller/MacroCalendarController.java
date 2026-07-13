package com.pinet.feature.calendar.controller;

import com.pinet.common.validation.MarketInput;
import com.pinet.feature.calendar.domain.MacroEvent;
import com.pinet.feature.calendar.provider.TradingViewMacroCalendarProvider;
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
        return provider.getEvents(MarketInput.yearMonth(year, month));
    }
}
