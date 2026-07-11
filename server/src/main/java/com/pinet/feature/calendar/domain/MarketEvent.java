package com.pinet.feature.calendar.domain;

import java.time.LocalDate;

public record MarketEvent(
        String id,
        String symbol,
        String stockName,
        String market,
        String eventType,
        String title,
        String location,
        LocalDate date,
        String time,
        String source,
        String sourceUrl
) {
}
