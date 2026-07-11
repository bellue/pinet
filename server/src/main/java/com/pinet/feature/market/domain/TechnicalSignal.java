package com.pinet.feature.market.domain;

import java.time.Instant;
import java.util.List;

public record TechnicalSignal(
        String symbol,
        int score,
        String tone,
        String label,
        Instant updatedAt,
        List<Factor> factors,
        String methodology
) {
    public record Factor(
            String label,
            String value,
            String tone,
            String detail
    ) {
    }
}
