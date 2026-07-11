package com.pinet.feature.calendar.domain;

import java.time.LocalDate;

public record MacroEvent(
        String id,
        String country,
        int importance,
        String title,
        String originalTitle,
        LocalDate date,
        String time,
        String actual,
        String forecast,
        String previous,
        String investmentPoint,
        String source,
        String sourceUrl
) {
}
