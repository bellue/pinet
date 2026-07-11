package com.pinet.feature.market.controller;

import com.pinet.feature.market.domain.StockQuote;
import com.pinet.feature.market.service.MarketQuoteService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/market/quotes")
public class MarketQuoteController {

    private final MarketQuoteService marketQuoteService;

    public MarketQuoteController(MarketQuoteService marketQuoteService) {
        this.marketQuoteService = marketQuoteService;
    }

    @GetMapping("/{symbol}")
    public StockQuote getQuote(@PathVariable String symbol) {
        return marketQuoteService.getQuote(symbol);
    }

    @GetMapping
    public List<StockQuote> getQuotes(@RequestParam List<String> symbols) {
        return marketQuoteService.getQuotes(symbols);
    }
}
