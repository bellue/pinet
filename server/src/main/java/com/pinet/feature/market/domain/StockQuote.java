package com.pinet.feature.market.domain;

import java.time.Instant;

public record StockQuote(
        String symbol,
        long price,
        long change,
        double changeRate,
        long volume,
        String source,
        Instant updatedAt,
        String session,
        String marketStatus,
        Long krxPrice,
        Long nxtPrice
) {
}
