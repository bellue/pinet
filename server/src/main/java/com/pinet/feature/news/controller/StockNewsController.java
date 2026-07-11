package com.pinet.feature.news.controller;

import com.pinet.feature.market.provider.NaverStockCatalogProvider;
import com.pinet.feature.news.domain.StockNews;
import com.pinet.feature.news.provider.NaverStockNewsProvider;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/news")
public class StockNewsController {

    private static final int MAX_SYMBOLS = 10;

    private final NaverStockNewsProvider newsProvider;
    private final NaverStockCatalogProvider catalogProvider;

    public StockNewsController(NaverStockNewsProvider newsProvider, NaverStockCatalogProvider catalogProvider) {
        this.newsProvider = newsProvider;
        this.catalogProvider = catalogProvider;
    }

    @GetMapping
    public List<StockNews> getNews(
            @RequestParam List<String> symbols,
            @RequestParam(defaultValue = "5") int limit
    ) {
        List<String> normalized = symbols.stream().map(String::trim).distinct().toList();
        if (normalized.isEmpty() || normalized.size() > MAX_SYMBOLS) {
            throw new IllegalArgumentException("뉴스는 한 번에 1~10개 종목을 조회할 수 있습니다.");
        }
        if (normalized.stream().anyMatch(symbol -> !symbol.matches("[0-9]{6}"))) {
            throw new IllegalArgumentException("종목코드는 6자리 숫자여야 합니다.");
        }
        int normalizedLimit = Math.max(1, Math.min(limit, 20));
        return normalized.stream()
                .flatMap(symbol -> newsProvider.getNews(
                        symbol,
                        catalogProvider.getStock(symbol).name(),
                        normalizedLimit
                ).stream())
                .sorted((left, right) -> right.publishedAt().compareTo(left.publishedAt()))
                .toList();
    }
}
