package com.marketplace;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.ActiveProfiles;

/**
 * Full context load, including the RabbitMQ listener containers, so it requires a running
 * RabbitMQ and Redis (e.g. {@code docker compose up -d rabbitmq redis}) alongside the H2
 * in-memory database used for the "test" profile.
 */
@SpringBootTest
@ActiveProfiles("test")
class MarketplaceApplicationTests {

    @Test
    void contextLoads(ApplicationContext context) {
        assertThat(context).isNotNull();
    }
}
