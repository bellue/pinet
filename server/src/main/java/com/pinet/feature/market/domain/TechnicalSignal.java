package com.pinet.feature.market.domain;

import java.time.Instant;
import java.util.List;

public record TechnicalSignal(
        String symbol,
        int score,
        String tone,
        String label,
        Instant updatedAt,
        PriceLevel support,
        PriceLevel resistance,
        List<Factor> factors,
        String methodology
) {
    public record PriceLevel(
            String type,
            double price,
            double distanceRate,
            String basis,
            String detail
    ) {
    }

    public record Factor(
            String label,
            String value,
            String tone,
            String detail
    ) {
    }
}
