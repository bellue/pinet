package com.pinet.feature.market.provider;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.pinet.common.api.ExternalApiException;
import com.pinet.config.KisProperties;
import com.pinet.feature.market.domain.StockQuote;
import java.time.Instant;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
@Primary
@ConditionalOnProperty(name = "pinet.kis.enabled", havingValue = "true")
public class KisQuoteProvider implements QuoteProvider {

    private static final String INQUIRE_PRICE_TR_ID = "FHKST01010100";

    private final KisProperties properties;
    private final KisTokenManager tokenManager;
    private final RestClient restClient;

    public KisQuoteProvider(KisProperties properties, KisTokenManager tokenManager) {
        this.properties = properties;
        this.tokenManager = tokenManager;
        this.restClient = RestClient.builder().baseUrl(properties.baseUrl()).build();
    }

    @Override
    public StockQuote getQuote(String symbol) {
        try {
            KisPriceResponse response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/uapi/domestic-stock/v1/quotations/inquire-price")
                            .queryParam("FID_COND_MRKT_DIV_CODE", "UN")
                            .queryParam("FID_INPUT_ISCD", symbol)
                            .build())
                    .header("authorization", "Bearer " + tokenManager.getAccessToken())
                    .header("appkey", properties.appKey())
                    .header("appsecret", properties.appSecret())
                    .header("tr_id", INQUIRE_PRICE_TR_ID)
                    .header("custtype", "P")
                    .retrieve()
                    .body(KisPriceResponse.class);

            if (response == null || !"0".equals(response.resultCode()) || response.output() == null) {
                String message = response == null ? "빈 응답" : response.message();
                throw new ExternalApiException("KIS 현재가 조회 실패: " + message);
            }
            KisPriceOutput output = response.output();
            return new StockQuote(
                    symbol,
                    parseLong(output.currentPrice()),
                    parseLong(output.change()),
                    parseDouble(output.changeRate()),
                    parseLong(output.volume()),
                    source(),
                    Instant.now(),
                    "REGULAR",
                    null,
                    parseLong(output.currentPrice()),
                    null
            );
        } catch (RestClientException exception) {
            throw new ExternalApiException("KIS 현재가 요청에 실패했습니다.", exception);
        }
    }

    @Override
    public String source() {
        return "KIS";
    }

    private long parseLong(String value) {
        try {
            return Long.parseLong(value == null || value.isBlank() ? "0" : value.trim());
        } catch (NumberFormatException exception) {
            throw new ExternalApiException("KIS 숫자 응답을 해석하지 못했습니다.", exception);
        }
    }

    private double parseDouble(String value) {
        try {
            return Double.parseDouble(value == null || value.isBlank() ? "0" : value.trim());
        } catch (NumberFormatException exception) {
            throw new ExternalApiException("KIS 등락률 응답을 해석하지 못했습니다.", exception);
        }
    }

    private record KisPriceResponse(
            @JsonProperty("rt_cd") String resultCode,
            @JsonProperty("msg1") String message,
            KisPriceOutput output
    ) {
    }

    private record KisPriceOutput(
            @JsonProperty("stck_prpr") String currentPrice,
            @JsonProperty("prdy_vrss") String change,
            @JsonProperty("prdy_ctrt") String changeRate,
            @JsonProperty("acml_vol") String volume
    ) {
    }
}
