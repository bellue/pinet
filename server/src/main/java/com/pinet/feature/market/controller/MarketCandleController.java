package com.pinet.feature.market.controller;

import com.pinet.common.validation.MarketInput;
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
        return provider.getCandles(MarketInput.domesticSymbol(symbol), timeframe, from);
    }
}
