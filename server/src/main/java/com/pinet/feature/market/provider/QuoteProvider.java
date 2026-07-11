package com.pinet.feature.market.provider;

import com.pinet.feature.market.domain.StockQuote;
import java.util.List;

public interface QuoteProvider {

    StockQuote getQuote(String symbol);

    default List<StockQuote> getQuotes(List<String> symbols) {
        return symbols.stream().map(this::getQuote).toList();
    }

    String source();
}
