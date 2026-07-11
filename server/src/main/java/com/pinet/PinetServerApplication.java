package com.pinet;

import com.pinet.config.KisProperties;
import com.pinet.config.KrxKindProperties;
import com.pinet.config.NaverFinanceProperties;
import com.pinet.config.NasdaqProperties;
import com.pinet.config.OpenDartProperties;
import com.pinet.config.SonmulProperties;
import com.pinet.config.TradingViewProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties({KisProperties.class, KrxKindProperties.class, NasdaqProperties.class, NaverFinanceProperties.class, OpenDartProperties.class, SonmulProperties.class, TradingViewProperties.class})
public class PinetServerApplication {

    public static void main(String[] args) {
        SpringApplication.run(PinetServerApplication.class, args);
    }
}
