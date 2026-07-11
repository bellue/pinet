package com.pinet.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "pinet.open-dart")
public record OpenDartProperties(String baseUrl, String apiKey) {
}
