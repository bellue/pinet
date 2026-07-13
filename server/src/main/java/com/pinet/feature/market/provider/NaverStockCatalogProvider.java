package com.pinet.feature.market.provider;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.pinet.common.exception.ExternalApiException;
import com.pinet.common.exception.ResourceNotFoundException;
import com.pinet.common.validation.MarketInput;
import com.pinet.config.NaverFinanceProperties;
import com.pinet.feature.market.domain.ListedStock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class NaverStockCatalogProvider {

    private static final List<String> MARKETS = List.of("KOSPI", "KOSDAQ");
    private static final Duration CACHE_DURATION = Duration.ofHours(6);
    private static final int PAGE_SIZE = 100;

    private final RestClient restClient;
    private volatile CatalogCache cache;

    @Autowired
    public NaverStockCatalogProvider(NaverFinanceProperties properties) {
        this(RestClient.builder().baseUrl(properties.apiBaseUrl()).build());
    }

    NaverStockCatalogProvider(RestClient restClient) {
        this.restClient = restClient;
    }

    public List<ListedStock> search(String keyword, int limit) {
        String normalized = searchKey(keyword);
        if (normalized.isBlank()) {
            return List.of();
        }
        return getCatalog().stream()
                .filter(stock -> searchKey(stock.symbol()).contains(normalized)
                        || searchKey(stock.name()).contains(normalized))
                .sorted(Comparator.comparingInt(stock -> matchScore(stock, normalized)))
                .limit(limit)
                .toList();
    }

    public ListedStock getStock(String symbol) {
        return getCatalog().stream()
                .filter(stock -> stock.symbol().equals(symbol))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("상장 종목을 찾을 수 없습니다."));
    }

    public List<ListedStock> getStocks() {
        return getCatalog();
    }

    public List<ListedStock> getTopMarketCap(int limit) {
        return getCatalog().stream()
                .filter(stock -> "stock".equals(stock.securityType()))
                .sorted(Comparator.comparingLong(ListedStock::marketCapValue).reversed())
                .limit(limit)
                .toList();
    }

    private int matchScore(ListedStock stock, String keyword) {
        if (searchKey(stock.symbol()).equals(keyword) || searchKey(stock.name()).equals(keyword)) return 0;
        if (searchKey(stock.symbol()).startsWith(keyword) || searchKey(stock.name()).startsWith(keyword)) return 1;
        return 2;
    }

    private String searchKey(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.KOREAN).replaceAll("[\\s._-]", "");
    }

    private List<ListedStock> getCatalog() {
        CatalogCache current = cache;
        if (current != null && current.expiresAt().isAfter(Instant.now())) {
            return current.stocks();
        }
        return refreshCatalog();
    }

    private synchronized List<ListedStock> refreshCatalog() {
        CatalogCache current = cache;
        if (current != null && current.expiresAt().isAfter(Instant.now())) {
            return current.stocks();
        }

        Map<String, ListedStock> stocksBySymbol = new LinkedHashMap<>();
        for (String market : MARKETS) {
            loadMarket(market).stream()
                    .filter(stock -> MarketInput.isDomesticSymbol(stock.itemCode()))
                    .map(this::toListedStock)
                    .forEach(stock -> stocksBySymbol.putIfAbsent(stock.symbol(), stock));
        }

        if (stocksBySymbol.isEmpty()) {
            throw new ExternalApiException("국내 상장종목 목록을 불러오지 못했습니다.");
        }
        List<ListedStock> stocks = List.copyOf(new ArrayList<>(stocksBySymbol.values()));
        cache = new CatalogCache(stocks, Instant.now().plus(CACHE_DURATION));
        return stocks;
    }

    private List<NaverListedStock> loadMarket(String market) {
        MarketStocksResponse first = getMarketPage(market, 1);
        if (first == null || first.stocks() == null) return List.of();

        List<NaverListedStock> stocks = new ArrayList<>(first.stocks());
        int pageCount = Math.max(1, (int) Math.ceil(first.totalCount() / (double) PAGE_SIZE));
        for (int page = 2; page <= pageCount; page++) {
            MarketStocksResponse response = getMarketPage(market, page);
            if (response != null && response.stocks() != null) {
                stocks.addAll(response.stocks());
            }
        }
        return stocks;
    }

    private MarketStocksResponse getMarketPage(String market, int page) {
        return restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/api/stocks/marketValue/{market}")
                        .queryParam("page", page)
                        .queryParam("pageSize", PAGE_SIZE)
                        .build(market))
                .retrieve()
                .body(MarketStocksResponse.class);
    }

    private ListedStock toListedStock(NaverListedStock stock) {
        String market = stock.exchange() == null || stock.exchange().name() == null
                ? "KOSPI"
                : stock.exchange().name();
        NaverOverMarketPrice overMarket = stock.overMarketPriceInfo();
        boolean useNxt = overMarket != null && overMarket.overPrice() != null && !overMarket.overPrice().isBlank();
        long price = useNxt ? parseLong(overMarket.overPrice()) : parseLong(stock.price());
        long change = useNxt
                ? signedLong(overMarket.change(), overMarket.direction())
                : parseLong(stock.change());
        double changeRate = useNxt
                ? signedDouble(overMarket.changeRate(), overMarket.direction())
                : parseDouble(stock.changeRate());
        return new ListedStock(
                stock.itemCode(),
                stock.stockName(),
                market,
                price,
                change,
                changeRate,
                parseLong(stock.volume()),
                stock.marketCap() == null ? "-" : stock.marketCap(),
                parseLong(stock.marketCapValue()),
                List.of(),
                useNxt ? "NAVER_NXT" : "NAVER",
                useNxt ? overMarket.localTradedAt() : null,
                stock.stockEndType()
        );
    }

    private long signedLong(String value, Direction direction) {
        long parsed = parseLong(value);
        return direction != null && "FALLING".equals(direction.name()) ? -Math.abs(parsed) : parsed;
    }

    private double signedDouble(String value, Direction direction) {
        double parsed = parseDouble(value);
        return direction != null && "FALLING".equals(direction.name()) ? -Math.abs(parsed) : parsed;
    }

    private long parseLong(String value) {
        return Long.parseLong(value == null || value.isBlank() ? "0" : value.replace(",", "").trim());
    }

    private double parseDouble(String value) {
        return Double.parseDouble(value == null || value.isBlank() ? "0" : value.trim());
    }

    private record CatalogCache(List<ListedStock> stocks, Instant expiresAt) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record MarketStocksResponse(List<NaverListedStock> stocks, int totalCount) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverListedStock(
            String itemCode,
            String stockName,
            String stockEndType,
            @JsonProperty("closePriceRaw") String price,
            @JsonProperty("compareToPreviousClosePriceRaw") String change,
            @JsonProperty("fluctuationsRatio") String changeRate,
            @JsonProperty("accumulatedTradingVolumeRaw") String volume,
            @JsonProperty("marketValueHangeul") String marketCap,
            @JsonProperty("marketValue") String marketCapValue,
            NaverOverMarketPrice overMarketPriceInfo,
            @JsonProperty("stockExchangeType") Exchange exchange
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverOverMarketPrice(
            @JsonProperty("overPriceRaw") String overPrice,
            @JsonProperty("compareToPreviousClosePriceRaw") String change,
            @JsonProperty("fluctuationsRatio") String changeRate,
            String localTradedAt,
            @JsonProperty("compareToPreviousPrice") Direction direction
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Direction(String name) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Exchange(String name) {
    }
}
