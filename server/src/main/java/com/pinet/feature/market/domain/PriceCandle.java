package com.pinet.feature.market.domain;

public record PriceCandle(
        Object time,
        double open,
        double high,
        double low,
        double close,
        long volume
) {
}
