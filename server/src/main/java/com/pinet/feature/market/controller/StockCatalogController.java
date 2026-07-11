package com.pinet.feature.market.controller;

import com.pinet.feature.market.domain.ListedStock;
import com.pinet.feature.market.provider.NaverStockCatalogProvider;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/stocks")
public class StockCatalogController {

    private final NaverStockCatalogProvider provider;

    public StockCatalogController(NaverStockCatalogProvider provider) {
        this.provider = provider;
    }

    @GetMapping
    public List<ListedStock> getStocks(@RequestParam(required = false) List<String> symbols) {
        if (symbols == null || symbols.isEmpty()) return provider.getStocks();
        Set<String> requested = symbols.stream().map(String::trim).collect(Collectors.toSet());
        if (requested.stream().anyMatch(symbol -> !symbol.matches("[0-9]{6}"))) {
            throw new IllegalArgumentException("종목코드는 6자리 숫자여야 합니다.");
        }
        return provider.getStocks().stream().filter(stock -> requested.contains(stock.symbol())).toList();
    }

    @GetMapping("/search")
    public List<ListedStock> search(@RequestParam("q") String keyword) {
        return provider.search(keyword, 20);
    }

    @GetMapping("/top-market-cap")
    public List<ListedStock> getTopMarketCap(@RequestParam(defaultValue = "50") int limit) {
        if (limit < 1 || limit > 100) {
            throw new IllegalArgumentException("시가총액 상위 종목은 1~100개까지 조회할 수 있습니다.");
        }
        return provider.getTopMarketCap(limit);
    }

    @GetMapping("/{symbol}")
    public ListedStock getStock(@PathVariable String symbol) {
        return provider.getStock(symbol.trim().toUpperCase());
    }
}
