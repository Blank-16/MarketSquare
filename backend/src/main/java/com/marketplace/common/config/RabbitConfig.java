package com.marketplace.common.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Declares the topic exchanges and queues that back the checkout saga and catalog search sync. */
@Configuration
public class RabbitConfig {

    public static final String CATALOG_EXCHANGE = "catalog.events";
    public static final String ORDER_EXCHANGE = "order.events";

    public static final String PRODUCT_SYNC_QUEUE = "catalog.search-sync";
    public static final String ORDER_PAYMENT_QUEUE = "order.payment-events";
    public static final String ORDER_NOTIFICATION_QUEUE = "order.status-notification";

    @Bean
    public MessageConverter messageConverter() {
        return new Jackson2JsonMessageConverter();
    }

    @Bean
    public TopicExchange catalogExchange() {
        return new TopicExchange(CATALOG_EXCHANGE);
    }

    @Bean
    public TopicExchange orderExchange() {
        return new TopicExchange(ORDER_EXCHANGE);
    }

    @Bean
    public Queue productSyncQueue() {
        return new Queue(PRODUCT_SYNC_QUEUE, true);
    }

    @Bean
    public Queue orderPaymentQueue() {
        return new Queue(ORDER_PAYMENT_QUEUE, true);
    }

    @Bean
    public Queue orderNotificationQueue() {
        return new Queue(ORDER_NOTIFICATION_QUEUE, true);
    }

    @Bean
    public Binding productSyncBinding(Queue productSyncQueue, TopicExchange catalogExchange) {
        return BindingBuilder.bind(productSyncQueue).to(catalogExchange).with("product.*");
    }

    @Bean
    public Binding orderPaymentBinding(Queue orderPaymentQueue, TopicExchange orderExchange) {
        return BindingBuilder.bind(orderPaymentQueue).to(orderExchange).with("order.payment.*");
    }

    @Bean
    public Binding orderNotificationBinding(Queue orderNotificationQueue, TopicExchange orderExchange) {
        return BindingBuilder.bind(orderNotificationQueue).to(orderExchange).with("order.status.*");
    }
}
