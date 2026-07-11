package com.pinet.feature.market.service;

import com.pinet.feature.market.domain.PriceCandle;
import com.pinet.feature.market.domain.TechnicalSignal;
import com.pinet.feature.market.domain.TechnicalSignal.Factor;
import com.pinet.feature.market.provider.NaverCandleProvider;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;

@Service
public class TechnicalSignalService {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final NaverCandleProvider candleProvider;

    public TechnicalSignalService(NaverCandleProvider candleProvider) {
        this.candleProvider = candleProvider;
    }

    public TechnicalSignal getSignal(String symbol) {
        List<PriceCandle> candles = candleProvider.getCandles(
                symbol,
                "day",
                LocalDate.now(SEOUL).minusYears(2)
        );
        return calculate(symbol, candles, Instant.now());
    }

    TechnicalSignal calculate(String symbol, List<PriceCandle> candles, Instant updatedAt) {
        if (candles.size() < 60) {
            throw new IllegalStateException("기술 지표 계산에 필요한 일봉이 부족합니다.");
        }

        int lastIndex = candles.size() - 1;
        double close = candles.get(lastIndex).close();
        double previousClose = candles.get(lastIndex - 1).close();
        double sma20 = averageClose(candles, 20);
        double sma60 = averageClose(candles, 60);
        double rsi = rsi(candles, 14);
        double volumeAverage = averageVolume(candles, 20);
        double volumeRatio = volumeAverage == 0 ? 0 : candles.get(lastIndex).volume() / volumeAverage;
        double volatility20 = annualizedVolatility(candles, 20);
        double volatility252 = annualizedVolatility(candles, Math.min(252, candles.size() - 1));

        int score = 50;
        List<Factor> factors = new ArrayList<>();

        boolean above20 = close > sma20;
        boolean goldenOrder = sma20 > sma60;
        score += above20 ? 10 : -10;
        score += goldenOrder ? 15 : -15;
        String trendTone = above20 && goldenOrder ? "positive" : !above20 && !goldenOrder ? "caution" : "neutral";
        factors.add(new Factor(
                "이동평균",
                "20일선 %s · 20일선이 60일선 %s".formatted(above20 ? "상회" : "하회", goldenOrder ? "상회" : "하회"),
                trendTone,
                "종가 %,.0f원 · 20일 평균 %,.0f원 · 60일 평균 %,.0f원".formatted(close, sma20, sma60)
        ));

        String rsiTone;
        String rsiDetail;
        if (rsi >= 70) {
            score -= 5;
            rsiTone = "caution";
            rsiDetail = "70 이상으로 단기 과열 가능성을 함께 확인해야 합니다.";
        } else if (rsi >= 50) {
            score += 10;
            rsiTone = "positive";
            rsiDetail = "50 이상 70 미만으로 상승 모멘텀이 우세한 구간입니다.";
        } else if (rsi < 30) {
            score -= 10;
            rsiTone = "caution";
            rsiDetail = "30 미만으로 하락 모멘텀이 강한 구간입니다.";
        } else {
            rsiTone = "neutral";
            rsiDetail = "30 이상 50 미만으로 중립 범위에 있습니다.";
        }
        factors.add(new Factor("RSI(14)", oneDecimal(rsi), rsiTone, rsiDetail));

        boolean rising = close >= previousClose;
        String volumeTone = "neutral";
        String volumeDetail = "최근 거래량이 20일 평균과 유사한 범위입니다.";
        if (volumeRatio >= 1.2 && rising) {
            score += 10;
            volumeTone = "positive";
            volumeDetail = "상승일에 20일 평균보다 많은 거래량이 동반됐습니다.";
        } else if (volumeRatio >= 1.2) {
            score -= 10;
            volumeTone = "caution";
            volumeDetail = "하락일에 20일 평균보다 많은 거래량이 발생했습니다.";
        }
        factors.add(new Factor("거래량", "20일 평균 대비 " + oneDecimal(volumeRatio) + "배", volumeTone, volumeDetail));

        double volatilityRatio = volatility252 == 0 ? 1 : volatility20 / volatility252;
        String volatilityTone = "neutral";
        String volatilityLabel = "장기 평균 수준";
        String volatilityDetail = "최근 20일 변동성이 장기 변동성과 비슷합니다.";
        if (volatilityRatio >= 1.25) {
            score -= 5;
            volatilityTone = "caution";
            volatilityLabel = "장기 평균보다 높음";
            volatilityDetail = "최근 20일 연환산 변동성이 장기 변동성보다 25% 이상 높습니다.";
        } else if (volatilityRatio <= 0.75) {
            score += 5;
            volatilityLabel = "장기 평균보다 낮음";
            volatilityDetail = "최근 20일 연환산 변동성이 장기 변동성보다 25% 이상 낮습니다.";
        }
        factors.add(new Factor(
                "변동성",
                volatilityLabel,
                volatilityTone,
                "20일 " + oneDecimal(volatility20) + "% · 장기 " + oneDecimal(volatility252) + "% · " + volatilityDetail
        ));

        score = Math.max(0, Math.min(100, score));
        String tone = score >= 65 ? "positive" : score <= 35 ? "caution" : "neutral";
        String label = score >= 65 ? "긍정" : score <= 35 ? "주의" : "중립";
        return new TechnicalSignal(
                symbol,
                score,
                tone,
                label,
                updatedAt,
                List.copyOf(factors),
                "최근 실제 일봉의 20·60일 이동평균, RSI(14), 20일 거래량, 연환산 변동성을 규칙 기반으로 종합했습니다."
        );
    }

    private double averageClose(List<PriceCandle> candles, int period) {
        return candles.subList(candles.size() - period, candles.size()).stream()
                .mapToDouble(PriceCandle::close)
                .average()
                .orElse(0);
    }

    private double averageVolume(List<PriceCandle> candles, int period) {
        return candles.subList(candles.size() - period, candles.size()).stream()
                .mapToLong(PriceCandle::volume)
                .average()
                .orElse(0);
    }

    private double rsi(List<PriceCandle> candles, int period) {
        double gains = 0;
        double losses = 0;
        for (int index = candles.size() - period; index < candles.size(); index++) {
            double change = candles.get(index).close() - candles.get(index - 1).close();
            if (change > 0) gains += change;
            if (change < 0) losses -= change;
        }
        if (losses == 0) return gains == 0 ? 50 : 100;
        double relativeStrength = (gains / period) / (losses / period);
        return 100 - (100 / (1 + relativeStrength));
    }

    private double annualizedVolatility(List<PriceCandle> candles, int period) {
        List<Double> returns = new ArrayList<>();
        int start = candles.size() - period;
        for (int index = start; index < candles.size(); index++) {
            double previous = candles.get(index - 1).close();
            double current = candles.get(index).close();
            if (previous > 0 && current > 0) returns.add(Math.log(current / previous));
        }
        double mean = returns.stream().mapToDouble(Double::doubleValue).average().orElse(0);
        double variance = returns.stream().mapToDouble(value -> Math.pow(value - mean, 2)).sum()
                / Math.max(1, returns.size() - 1);
        return Math.sqrt(variance) * Math.sqrt(252) * 100;
    }

    private String oneDecimal(double value) {
        return String.format(Locale.US, "%.1f", value);
    }
}
