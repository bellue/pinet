package com.pinet.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "pinet.nasdaq")
public record NasdaqProperties(String baseUrl) {
}
