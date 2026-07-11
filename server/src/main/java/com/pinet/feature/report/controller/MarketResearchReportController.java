package com.pinet.feature.report.controller;

import com.pinet.feature.report.domain.MarketResearchReport;
import com.pinet.feature.report.provider.NaverMarketReportProvider;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reports/market")
public class MarketResearchReportController {

    private final NaverMarketReportProvider provider;

    public MarketResearchReportController(NaverMarketReportProvider provider) {
        this.provider = provider;
    }

    @GetMapping
    public List<MarketResearchReport> getReports() {
        return provider.getReports();
    }
}
