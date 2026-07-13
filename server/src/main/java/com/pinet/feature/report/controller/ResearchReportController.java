package com.pinet.feature.report.controller;

import com.pinet.common.validation.MarketInput;
import com.pinet.feature.report.domain.ResearchReport;
import com.pinet.feature.report.provider.NaverResearchReportProvider;
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reports")
public class ResearchReportController {

    private static final int MAX_SYMBOLS = 20;

    private final NaverResearchReportProvider provider;

    public ResearchReportController(NaverResearchReportProvider provider) {
        this.provider = provider;
    }

    @GetMapping
    public List<ResearchReport> getReports(@RequestParam List<String> symbols) {
        List<String> normalized = MarketInput.domesticSymbols(
                symbols,
                MAX_SYMBOLS,
                "리포트는 한 번에 1~20개 종목을 조회할 수 있습니다."
        );
        return provider.getReports(normalized);
    }

    @GetMapping("/{id}/original")
    public ResponseEntity<Void> openOriginal(@PathVariable String id, @RequestParam String symbol) {
        URI location = provider.resolveOriginal(id, MarketInput.domesticSymbol(symbol));
        return ResponseEntity.status(HttpStatus.FOUND).location(location).build();
    }
}
