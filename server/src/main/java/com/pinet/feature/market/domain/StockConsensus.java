package com.pinet.feature.market.domain;

public record StockConsensus(
        String symbol,
        String asOf,
        Double recommendationMean,
        Long targetPriceMean,
        String source
) {
}
