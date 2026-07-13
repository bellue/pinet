package com.pinet.feature.market.service;

import com.pinet.common.exception.InvalidRequestException;
import com.pinet.common.validation.MarketInput;
import com.pinet.feature.market.domain.StockQuote;
import com.pinet.feature.market.provider.QuoteProvider;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class MarketQuoteService {

    private static final int MAX_BATCH_SIZE = 20;

    private final QuoteProvider quoteProvider;

    public MarketQuoteService(QuoteProvider quoteProvider) {
        this.quoteProvider = quoteProvider;
    }

    public StockQuote getQuote(String symbol) {
        return quoteProvider.getQuote(MarketInput.quoteSymbol(symbol));
    }

    public List<StockQuote> getQuotes(List<String> symbols) {
        List<String> normalized = MarketInput.quoteSymbols(symbols);
        if (normalized.isEmpty()) {
            throw new InvalidRequestException("종목코드를 하나 이상 입력해 주세요.");
        }
        if (normalized.size() > MAX_BATCH_SIZE) {
            throw new InvalidRequestException("한 번에 최대 20개 종목을 조회할 수 있습니다.");
        }
        return quoteProvider.getQuotes(normalized);
    }

    public String source() {
        return quoteProvider.source();
    }
}
