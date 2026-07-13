package com.pinet.feature.market.provider;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.pinet.common.exception.ExternalApiException;
import com.pinet.config.NaverFinanceProperties;
import com.pinet.feature.market.domain.StockConsensus;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class NaverConsensusProvider {

    private static final Duration CACHE_DURATION = Duration.ofMinutes(10);

    private final RestClient restClient;
    private final Map<String, ConsensusCache> cache = new ConcurrentHashMap<>();

    @Autowired
    public NaverConsensusProvider(NaverFinanceProperties properties) {
        this(RestClient.builder().baseUrl(properties.apiBaseUrl()).build());
    }

    NaverConsensusProvider(RestClient restClient) {
        this.restClient = restClient;
    }

    public StockConsensus getConsensus(String symbol) {
        ConsensusCache current = cache.get(symbol);
        if (current != null && current.expiresAt().isAfter(Instant.now())) {
            return current.consensus();
        }

        try {
            IntegrationResponse response = restClient.get()
                    .uri("/api/stock/{symbol}/integration", symbol)
                    .retrieve()
                    .body(IntegrationResponse.class);
            NaverConsensus value = response == null ? null : response.consensusInfo();
            StockConsensus consensus = new StockConsensus(
                    symbol,
                    value == null ? null : value.createDate(),
                    parseDouble(value == null ? null : value.recommMean()),
                    parseLong(value == null ? null : value.priceTargetMean()),
                    "NAVER"
            );
            cache.put(symbol, new ConsensusCache(consensus, Instant.now().plus(CACHE_DURATION)));
            return consensus;
        } catch (RuntimeException exception) {
            if (current != null) return current.consensus();
            throw new ExternalApiException("네이버 금융 컨센서스 요청에 실패했습니다.", exception);
        }
    }

    private Double parseDouble(String value) {
        if (value == null || value.isBlank()) return null;
        return new BigDecimal(value.replace(",", "").trim()).doubleValue();
    }

    private Long parseLong(String value) {
        if (value == null || value.isBlank()) return null;
        return new BigDecimal(value.replace(",", "").trim()).longValue();
    }

    private record ConsensusCache(StockConsensus consensus, Instant expiresAt) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record IntegrationResponse(NaverConsensus consensusInfo) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record NaverConsensus(String createDate, String recommMean, String priceTargetMean) {
    }
}
