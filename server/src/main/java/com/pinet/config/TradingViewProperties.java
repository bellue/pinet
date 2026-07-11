package com.pinet.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "pinet.trading-view")
public record TradingViewProperties(String economicCalendarBaseUrl) {
}
