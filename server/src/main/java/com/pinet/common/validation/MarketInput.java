package com.pinet.common.validation;

import com.pinet.common.exception.InvalidRequestException;
import java.time.DateTimeException;
import java.time.YearMonth;
import java.util.List;
import java.util.Locale;
import java.util.function.Function;
import java.util.regex.Pattern;

public final class MarketInput {

    private static final Pattern DOMESTIC_SYMBOL = Pattern.compile("[0-9]{6}");
    private static final Pattern QUOTE_SYMBOL = Pattern.compile("(?:[0-9]{6}|Q[0-9]{6})");

    private MarketInput() {
    }

    public static String domesticSymbol(String value) {
        String symbol = normalize(value);
        if (!isDomesticSymbol(symbol)) {
            throw new InvalidRequestException("종목코드는 6자리 숫자여야 합니다.");
        }
        return symbol;
    }

    public static String optionalDomesticSymbol(String value) {
        return value == null || value.isBlank() ? "" : domesticSymbol(value);
    }

    public static boolean isDomesticSymbol(String value) {
        return value != null && DOMESTIC_SYMBOL.matcher(value).matches();
    }

    public static String quoteSymbol(String value) {
        String symbol = normalize(value);
        if (!QUOTE_SYMBOL.matcher(symbol).matches()) {
            throw new InvalidRequestException("종목코드는 6자리 숫자 또는 Q와 6자리 숫자 조합이어야 합니다.");
        }
        return symbol;
    }

    public static List<String> domesticSymbols(List<String> values) {
        return normalizeSymbols(values, MarketInput::domesticSymbol);
    }

    public static List<String> domesticSymbols(List<String> values, int maxSize, String sizeMessage) {
        List<String> symbols = domesticSymbols(values);
        validateBatchSize(symbols, maxSize, sizeMessage);
        return symbols;
    }

    public static List<String> quoteSymbols(List<String> values) {
        return normalizeSymbols(values, MarketInput::quoteSymbol);
    }

    public static YearMonth yearMonth(int year, int month) {
        if (year < 1999 || year > 2100) {
            throw new InvalidRequestException("조회 연도가 올바르지 않습니다.");
        }
        try {
            return YearMonth.of(year, month);
        } catch (DateTimeException exception) {
            throw new InvalidRequestException("조회 월이 올바르지 않습니다.");
        }
    }

    private static List<String> normalizeSymbols(List<String> values, Function<String, String> normalizer) {
        if (values == null) {
            return List.of();
        }
        return values.stream().map(normalizer).distinct().toList();
    }

    private static void validateBatchSize(List<String> symbols, int maxSize, String sizeMessage) {
        if (symbols.isEmpty() || symbols.size() > maxSize) {
            throw new InvalidRequestException(sizeMessage);
        }
    }

    private static String normalize(String value) {
        return value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
    }
}
