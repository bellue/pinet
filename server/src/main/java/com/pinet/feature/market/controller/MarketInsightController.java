package com.pinet.feature.market.controller;

import com.pinet.common.validation.MarketInput;
import com.pinet.feature.market.domain.StockConsensus;
import com.pinet.feature.market.domain.TechnicalSignal;
import com.pinet.feature.market.provider.NaverConsensusProvider;
import com.pinet.feature.market.service.TechnicalSignalService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/market")
public class MarketInsightController {

    private final NaverConsensusProvider consensusProvider;
    private final TechnicalSignalService signalService;

    public MarketInsightController(NaverConsensusProvider consensusProvider, TechnicalSignalService signalService) {
        this.consensusProvider = consensusProvider;
        this.signalService = signalService;
    }

    @GetMapping("/consensus/{symbol}")
    public StockConsensus getConsensus(@PathVariable String symbol) {
        return consensusProvider.getConsensus(MarketInput.domesticSymbol(symbol));
    }

    @GetMapping("/signals/{symbol}")
    public TechnicalSignal getSignal(@PathVariable String symbol) {
        return signalService.getSignal(MarketInput.domesticSymbol(symbol));
    }
}
