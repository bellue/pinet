package com.pinet.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "pinet.kis")
public record KisProperties(
        boolean enabled,
        String appKey,
        String appSecret,
        String baseUrl
) {
    public boolean hasCredentials() {
        return appKey != null && !appKey.isBlank() && appSecret != null && !appSecret.isBlank();
    }
}
