package com.pinet.feature.market.provider;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.pinet.common.api.ExternalApiException;
import com.pinet.config.KisProperties;
import java.time.Duration;
import java.time.Instant;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
@ConditionalOnProperty(name = "pinet.kis.enabled", havingValue = "true")
public class KisTokenManager {

    private final KisProperties properties;
    private final RestClient restClient;
    private volatile CachedToken cachedToken;

    public KisTokenManager(KisProperties properties) {
        if (!properties.hasCredentials()) {
            throw new IllegalStateException("KIS_ENABLED=true일 때 KIS_APP_KEY와 KIS_APP_SECRET이 필요합니다.");
        }
        this.properties = properties;
        this.restClient = RestClient.builder().baseUrl(properties.baseUrl()).build();
    }

    public String getAccessToken() {
        CachedToken current = cachedToken;
        if (current != null && current.expiresAt().isAfter(Instant.now().plus(Duration.ofMinutes(10)))) {
            return current.value();
        }
        return refreshToken();
    }

    private synchronized String refreshToken() {
        CachedToken current = cachedToken;
        if (current != null && current.expiresAt().isAfter(Instant.now().plus(Duration.ofMinutes(10)))) {
            return current.value();
        }
        try {
            TokenResponse response = restClient.post()
                    .uri("/oauth2/tokenP")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new TokenRequest("client_credentials", properties.appKey(), properties.appSecret()))
                    .retrieve()
                    .body(TokenResponse.class);
            if (response == null || response.accessToken() == null || response.accessToken().isBlank()) {
                throw new ExternalApiException("KIS 접근 토큰 응답이 올바르지 않습니다.");
            }
            long expiresIn = response.expiresIn() > 0 ? response.expiresIn() : Duration.ofHours(23).toSeconds();
            cachedToken = new CachedToken(response.accessToken(), Instant.now().plusSeconds(expiresIn));
            return response.accessToken();
        } catch (RestClientException exception) {
            throw new ExternalApiException("KIS 인증에 실패했습니다.", exception);
        }
    }

    private record TokenRequest(
            @JsonProperty("grant_type") String grantType,
            String appkey,
            String appsecret
    ) {
    }

    private record TokenResponse(
            @JsonProperty("access_token") String accessToken,
            @JsonProperty("expires_in") long expiresIn
    ) {
    }

    private record CachedToken(String value, Instant expiresAt) {
    }
}
