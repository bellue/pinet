package com.pinet.feature.market.provider;

import com.pinet.feature.market.domain.StockQuote;

public interface QuoteProvider {

    StockQuote getQuote(String symbol);

    String source();
}
