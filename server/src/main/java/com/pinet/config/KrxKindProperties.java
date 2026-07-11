package com.pinet.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "pinet.krx-kind")
public record KrxKindProperties(String baseUrl) {
}
