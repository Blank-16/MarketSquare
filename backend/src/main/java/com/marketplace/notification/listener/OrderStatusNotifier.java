package com.marketplace.notification.listener;

import com.marketplace.common.config.RabbitConfig;
import com.marketplace.notification.service.EmailTemplateService;
import com.marketplace.order.event.OrderStatusChanged;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

/**
 * Single consumer for order-status events, fanning out to both notification channels. Kept as one
 * listener rather than two separate ones on the same queue, since two @RabbitListener consumers
 * on one queue would compete for each message instead of both receiving it.
 */
@Component
public class OrderStatusNotifier {

    private static final Logger log = LoggerFactory.getLogger(OrderStatusNotifier.class);

    private final SimpMessagingTemplate messagingTemplate;
    private final EmailTemplateService emailTemplateService;

    public OrderStatusNotifier(SimpMessagingTemplate messagingTemplate, EmailTemplateService emailTemplateService) {
        this.messagingTemplate = messagingTemplate;
        this.emailTemplateService = emailTemplateService;
    }

    @RabbitListener(queues = RabbitConfig.ORDER_NOTIFICATION_QUEUE)
    public void onOrderStatusChanged(OrderStatusChanged event) {
        log.info("pushing order status update: order={} status={}", event.orderId(), event.newStatus());
        messagingTemplate.convertAndSend("/topic/orders." + event.buyerId(), event);
        emailTemplateService.sendOrderStatusEmail(event.buyerId().toString(), event.newStatus());
    }
}
