package com.pinet.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "pinet.naver-finance")
public record NaverFinanceProperties(
        String baseUrl,
        String apiBaseUrl,
        String chartBaseUrl,
        String researchBaseUrl
) {
}
