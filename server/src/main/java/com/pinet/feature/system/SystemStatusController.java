package com.pinet.feature.system;

import com.pinet.feature.market.service.MarketQuoteService;
import java.time.Instant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/system")
public class SystemStatusController {

    private final MarketQuoteService marketQuoteService;

    public SystemStatusController(MarketQuoteService marketQuoteService) {
        this.marketQuoteService = marketQuoteService;
    }

    @GetMapping("/status")
    public SystemStatus status() {
        String source = marketQuoteService.source();
        return new SystemStatus("DEMO".equals(source) ? "DEMO" : "LIVE", source, 2_000, Instant.now());
    }

    public record SystemStatus(String mode, String marketDataSource, int pollingIntervalMs, Instant serverTime) {
    }
}
