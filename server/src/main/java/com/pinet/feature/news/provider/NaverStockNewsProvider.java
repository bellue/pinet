package com.pinet.feature.news.provider;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.pinet.common.exception.ExternalApiException;
import com.pinet.config.NaverFinanceProperties;
import com.pinet.feature.news.domain.StockNews;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.HtmlUtils;

@Component
public class NaverStockNewsProvider {

    private static final Duration CACHE_DURATION = Duration.ofMinutes(5);
    private static final DateTimeFormatter NAVER_DATE = DateTimeFormatter.ofPattern("yyyyMMddHHmm");
    private static final ZoneOffset SEOUL_OFFSET = ZoneOffset.ofHours(9);
    private static final int MAX_PAGE_SIZE = 20;
    private static final int MAX_NEWS = 100;
    private static final int MAX_PAGES = MAX_NEWS / MAX_PAGE_SIZE;

    private final RestClient restClient;
    private final Map<String, NewsCache> cache = new ConcurrentHashMap<>();

    @Autowired
    public NaverStockNewsProvider(NaverFinanceProperties properties) {
        this(RestClient.builder().baseUrl(properties.apiBaseUrl()).build());
    }

    NaverStockNewsProvider(RestClient restClient) {
        this.restClient = restClient;
    }

    public List<StockNews> getNews(String symbol, String stockName, int limit) {
        int requestedLimit = Math.max(1, Math.min(limit, MAX_NEWS));
        NewsCache current = cache.get(symbol);
        if (current != null
                && current.expiresAt().isAfter(Instant.now())
                && (current.complete() || current.loadedLimit() >= requestedLimit)) {
            return current.news().stream().limit(requestedLimit).toList();
        }

        try {
            Map<String, StockNews> uniqueNews = new LinkedHashMap<>();
            boolean complete = false;
            int page = 1;
            while (uniqueNews.size() < requestedLimit && page <= MAX_PAGES) {
                int pageSize = Math.min(MAX_PAGE_SIZE, requestedLimit - uniqueNews.size());
                List<StockNews> pageNews = loadPage(symbol, stockName, page, pageSize);
                pageNews.forEach(news -> uniqueNews.putIfAbsent(news.id(), news));
                if (pageNews.size() < pageSize) {
                    complete = true;
                    break;
                }
                page++;
            }
            List<StockNews> news = new ArrayList<>(uniqueNews.values()).stream()
                    .sorted((left, right) -> right.publishedAt().compareTo(left.publishedAt()))
                    .limit(requestedLimit)
                    .toList();
            cache.put(symbol, new NewsCache(news, Instant.now().plus(CACHE_DURATION), requestedLimit, complete));
            return news;
        } catch (RuntimeException exception) {
            if (current != null) return current.news().stream().limit(requestedLimit).toList();
            throw new ExternalApiException("네이버 금융 뉴스 요청에 실패했습니다.", exception);
        }
    }

    private List<StockNews> loadPage(String symbol, String stockName, int page, int pageSize) {
        List<NaverNewsGroup> response = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/api/news/stock/{symbol}")
                        .queryParam("pageSize", pageSize)
                        .queryParam("page", page)
                        .build(symbol))
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
        if (response == null) return List.of();
        return response.stream()
                .filter(group -> group.items() != null)
                .flatMap(group -> group.items().stream())
                .map(item -> toStockNews(symbol, stockName, item))
                .toList();
    }

    private StockNews toStockNews(String symbol, String stockName, NaverNews item) {
        return new StockNews(
                item.id(),
                symbol,
                stockName,
                clean(item.titleFull() == null ? item.title() : item.titleFull()),
                item.officeName(),
                parseDate(item.datetime()),
                clean(item.body()),
                item.mobileNewsUrl()
        );
    }

    private OffsetDateTime parseDate(String value) {
        return LocalDateTime.parse(value, NAVER_DATE).atOffset(SEOUL_OFFSET);
    }

    private String clean(String value) {
        return HtmlUtils.htmlUnescape(value == null ? "" : value).replaceAll("\\s+", " ").trim();
    }

    private record NewsCache(List<StockNews> news, Instant expiresAt, int loadedLimit, boolean complete) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverNewsGroup(List<NaverNews> items) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverNews(
            String id,
            String officeName,
            String datetime,
            String title,
            String titleFull,
            String body,
            String mobileNewsUrl
    ) {
    }
}
