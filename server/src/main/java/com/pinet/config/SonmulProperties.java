package com.pinet.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "pinet.sonmul")
public record SonmulProperties(String baseUrl) {
}
