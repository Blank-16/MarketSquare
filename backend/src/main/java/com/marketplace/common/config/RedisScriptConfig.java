package com.marketplace.common.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;

@Configuration
public class RedisScriptConfig {

  @Bean
  public RedisScript<Long> reserveStockScript() {
    DefaultRedisScript<Long> script = new DefaultRedisScript<>();
    script.setLocation(new ClassPathResource("scripts/reserve_stock.lua"));
    script.setResultType(Long.class);
    return script;
  }

  @Bean
  public RedisScript<Long> releaseStockOnceScript() {
    DefaultRedisScript<Long> script = new DefaultRedisScript<>();
    script.setLocation(new ClassPathResource("scripts/release_stock_once.lua"));
    script.setResultType(Long.class);
    return script;
  }
}
