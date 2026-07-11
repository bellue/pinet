package com.pinet;

import com.pinet.config.KisProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(KisProperties.class)
public class PinetServerApplication {

    public static void main(String[] args) {
        SpringApplication.run(PinetServerApplication.class, args);
    }
}
