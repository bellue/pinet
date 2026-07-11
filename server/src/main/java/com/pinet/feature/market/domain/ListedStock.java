package com.pinet.feature.market.domain;

import java.util.List;

public record ListedStock(
        String symbol,
        String name,
        String market,
        long price,
        long change,
        double changeRate,
        long volume,
        String marketCap,
        long marketCapValue,
        List<Long> sparkline,
        String priceSource,
        String priceUpdatedAt,
        String securityType
) {
}
