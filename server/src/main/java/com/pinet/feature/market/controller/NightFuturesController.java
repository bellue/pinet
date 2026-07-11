package com.pinet.feature.market.controller;

import com.pinet.feature.market.domain.PriceCandle;
import com.pinet.feature.market.provider.SonmulNightFuturesProvider;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/market/night-futures")
public class NightFuturesController {

    private final SonmulNightFuturesProvider provider;

    public NightFuturesController(SonmulNightFuturesProvider provider) {
        this.provider = provider;
    }

    @GetMapping("/candles")
    public List<PriceCandle> getCandles() {
        return provider.getFiveMinuteCandles();
    }
}
