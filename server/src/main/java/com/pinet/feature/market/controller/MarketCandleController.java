package com.pinet.feature.market.controller;

import com.pinet.feature.market.domain.PriceCandle;
import com.pinet.feature.market.provider.NaverCandleProvider;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/market/candles")
public class MarketCandleController {

    private final NaverCandleProvider provider;

    public MarketCandleController(NaverCandleProvider provider) {
        this.provider = provider;
    }

    @GetMapping("/{symbol}")
    public List<PriceCandle> getCandles(
            @PathVariable String symbol,
            @RequestParam(defaultValue = "day") String timeframe,
            @RequestParam(defaultValue = "2000-01-01") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from
    ) {
        String normalized = symbol.trim().toUpperCase();
        if (!normalized.matches("[0-9]{6}")) {
            throw new IllegalArgumentException("종목코드는 6자리 숫자여야 합니다.");
        }
        return provider.getCandles(normalized, timeframe, from);
    }
}
