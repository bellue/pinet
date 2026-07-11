package com.pinet.feature.news.domain;

import java.time.OffsetDateTime;

public record StockNews(
        String id,
        String symbol,
        String stockName,
        String title,
        String source,
        OffsetDateTime publishedAt,
        String summary,
        String sourceUrl
) {
}
