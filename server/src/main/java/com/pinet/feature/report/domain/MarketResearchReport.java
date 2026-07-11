package com.pinet.feature.report.domain;

import java.util.List;

public record MarketResearchReport(
        String id,
        String market,
        String broker,
        String title,
        String publishedAt,
        List<String> summary,
        String sourceUrl
) {
}
