package com.pinet.feature.market.service;

import com.pinet.feature.market.domain.StockQuote;
import com.pinet.feature.market.provider.QuoteProvider;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

@Service
public class MarketQuoteService {

    private static final Pattern SYMBOL_PATTERN = Pattern.compile("^(?:[0-9]{6}|Q[0-9]{6})$");
    private static final int MAX_BATCH_SIZE = 20;

    private final QuoteProvider quoteProvider;

    public MarketQuoteService(QuoteProvider quoteProvider) {
        this.quoteProvider = quoteProvider;
    }

    public StockQuote getQuote(String symbol) {
        return quoteProvider.getQuote(normalizeSymbol(symbol));
    }

    public List<StockQuote> getQuotes(List<String> symbols) {
        List<String> normalized = symbols.stream().map(this::normalizeSymbol).distinct().toList();
        if (normalized.isEmpty()) {
            throw new IllegalArgumentException("종목코드를 하나 이상 입력해 주세요.");
        }
        if (normalized.size() > MAX_BATCH_SIZE) {
            throw new IllegalArgumentException("한 번에 최대 20개 종목을 조회할 수 있습니다.");
        }
        return normalized.stream().map(quoteProvider::getQuote).toList();
    }

    public String source() {
        return quoteProvider.source();
    }

    private String normalizeSymbol(String symbol) {
        String normalized = symbol == null ? "" : symbol.trim().toUpperCase();
        if (!SYMBOL_PATTERN.matcher(normalized).matches()) {
            throw new IllegalArgumentException("종목코드는 6자리 숫자 또는 Q와 6자리 숫자 조합이어야 합니다.");
        }
        return normalized;
    }
}
