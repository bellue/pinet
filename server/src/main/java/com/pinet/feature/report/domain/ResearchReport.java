package com.pinet.feature.report.domain;

import java.util.List;

public record ResearchReport(
        String id,
        String symbol,
        String stockName,
        String broker,
        String analyst,
        String title,
        String opinion,
        Long targetPrice,
        Long previousTargetPrice,
        String publishedAt,
        List<String> summary,
        String sourceUrl
) {
}
