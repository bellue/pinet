package com.pinet.feature.market.service;

import com.pinet.common.exception.InsufficientDataException;
import com.pinet.feature.market.domain.PriceCandle;
import com.pinet.feature.market.domain.TechnicalSignal;
import com.pinet.feature.market.domain.TechnicalSignal.Factor;
import com.pinet.feature.market.domain.TechnicalSignal.PriceLevel;
import com.pinet.feature.market.provider.NaverCandleProvider;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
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
            throw new InsufficientDataException("기술 지표 계산에 필요한 일봉이 부족합니다.");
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
        double trendLine60 = regressionProjection(candles, 60);
        double low20 = lowestLow(candles, 20);
        double low60 = lowestLow(candles, 60);
        double high20 = highestHigh(candles, 20);
        double high60 = highestHigh(candles, 60);
        double atr14 = averageTrueRange(candles, 14);
        PriceLevel support = nearestSupport(close, sma20, sma60, trendLine60, low20, low60, atr14);
        PriceLevel resistance = nearestResistance(close, sma20, sma60, trendLine60, high20, high60, atr14);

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
                support,
                resistance,
                List.copyOf(factors),
                "최근 실제 일봉의 20·60일 이동평균, 60일 회귀 추세선, 최근 고저점, ATR(14), RSI(14), 거래량과 변동성을 규칙 기반으로 종합했습니다."
        );
    }

    private PriceLevel nearestSupport(
            double close,
            double sma20,
            double sma60,
            double trendLine60,
            double low20,
            double low60,
            double atr14
    ) {
        List<LevelCandidate> candidates = List.of(
                new LevelCandidate(sma20, "20일 이동평균선"),
                new LevelCandidate(sma60, "60일 이동평균선"),
                new LevelCandidate(trendLine60, "60일 회귀 추세선"),
                new LevelCandidate(low20, "최근 20일 저점"),
                new LevelCandidate(low60, "최근 60일 저점")
        );
        LevelCandidate selected = candidates.stream()
                .filter(candidate -> candidate.price() > 0 && candidate.price() < close)
                .max(Comparator.comparingDouble(LevelCandidate::price))
                .orElseGet(() -> new LevelCandidate(Math.max(1, close - Math.max(1, atr14)), "14일 ATR 하단"));
        return priceLevel("support", close, selected, "지지 구간");
    }

    private PriceLevel nearestResistance(
            double close,
            double sma20,
            double sma60,
            double trendLine60,
            double high20,
            double high60,
            double atr14
    ) {
        List<LevelCandidate> candidates = List.of(
                new LevelCandidate(sma20, "20일 이동평균선"),
                new LevelCandidate(sma60, "60일 이동평균선"),
                new LevelCandidate(trendLine60, "60일 회귀 추세선"),
                new LevelCandidate(high20, "최근 20일 고점"),
                new LevelCandidate(high60, "최근 60일 고점")
        );
        LevelCandidate selected = candidates.stream()
                .filter(candidate -> candidate.price() > close)
                .min(Comparator.comparingDouble(LevelCandidate::price))
                .orElseGet(() -> new LevelCandidate(close + Math.max(1, atr14), "14일 ATR 상단"));
        return priceLevel("resistance", close, selected, "저항 구간");
    }

    private PriceLevel priceLevel(String type, double close, LevelCandidate candidate, String label) {
        double price = Math.round(candidate.price());
        double distanceRate = close == 0 ? 0 : ((price - close) / close) * 100;
        String direction = distanceRate >= 0 ? "높은" : "낮은";
        String detail = "%s은 현재가보다 %s%% %s %s 기반의 가장 가까운 가격대입니다."
                .formatted(label, oneDecimal(Math.abs(distanceRate)), direction, candidate.basis());
        return new PriceLevel(type, price, distanceRate, candidate.basis(), detail);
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

    private double regressionProjection(List<PriceCandle> candles, int period) {
        int start = candles.size() - period;
        double sumX = 0;
        double sumY = 0;
        double sumXY = 0;
        double sumXX = 0;
        for (int offset = 0; offset < period; offset++) {
            double value = candles.get(start + offset).close();
            sumX += offset;
            sumY += value;
            sumXY += offset * value;
            sumXX += offset * offset;
        }
        double denominator = (period * sumXX) - (sumX * sumX);
        if (denominator == 0) return candles.get(candles.size() - 1).close();
        double slope = ((period * sumXY) - (sumX * sumY)) / denominator;
        double intercept = (sumY - (slope * sumX)) / period;
        return intercept + (slope * period);
    }

    private double lowestLow(List<PriceCandle> candles, int period) {
        return candles.subList(candles.size() - period, candles.size()).stream()
                .mapToDouble(PriceCandle::low)
                .min()
                .orElse(0);
    }

    private double highestHigh(List<PriceCandle> candles, int period) {
        return candles.subList(candles.size() - period, candles.size()).stream()
                .mapToDouble(PriceCandle::high)
                .max()
                .orElse(0);
    }

    private double averageTrueRange(List<PriceCandle> candles, int period) {
        double total = 0;
        for (int index = candles.size() - period; index < candles.size(); index++) {
            PriceCandle candle = candles.get(index);
            double previousClose = candles.get(index - 1).close();
            double trueRange = Math.max(
                    candle.high() - candle.low(),
                    Math.max(Math.abs(candle.high() - previousClose), Math.abs(candle.low() - previousClose))
            );
            total += trueRange;
        }
        return total / period;
    }

    private String oneDecimal(double value) {
        return String.format(Locale.US, "%.1f", value);
    }

    private record LevelCandidate(double price, String basis) {
    }
}
