package com.pinet.feature.market.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.pinet.feature.market.domain.PriceCandle;
import com.pinet.feature.market.domain.TechnicalSignal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class TechnicalSignalServiceTest {

    @Test
    void calculatesSignalFromActualCandleShapeWithoutFabricatedConfidence() {
        TechnicalSignalService service = new TechnicalSignalService(null);
        List<PriceCandle> candles = new ArrayList<>();
        LocalDate start = LocalDate.of(2026, 1, 1);
        for (int index = 0; index < 80; index++) {
            double close = 100_000 + (index * 1_000);
            candles.add(new PriceCandle(
                    start.plusDays(index).toString(),
                    close - 500,
                    close + 1_000,
                    close - 1_000,
                    close,
                    index == 79 ? 2_000_000 : 1_000_000
            ));
        }

        TechnicalSignal signal = service.calculate("005930", candles, Instant.parse("2026-07-12T06:32:00Z"));

        assertThat(signal.symbol()).isEqualTo("005930");
        assertThat(signal.score()).isBetween(0, 100);
        assertThat(signal.factors()).extracting(TechnicalSignal.Factor::label)
                .containsExactly("이동평균", "RSI(14)", "거래량", "변동성");
        assertThat(signal.support().price()).isLessThan(candles.getLast().close());
        assertThat(signal.resistance().price()).isGreaterThan(candles.getLast().close());
        assertThat(signal.support().basis()).isNotBlank();
        assertThat(signal.resistance().basis()).isNotBlank();
        assertThat(signal.methodology()).contains("추세선", "규칙 기반");
    }
}
