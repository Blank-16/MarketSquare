package com.marketplace.notification.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Renders and would dispatch transactional email. No SMTP provider is wired for this MVP; sending
 * is logged instead so the notification flow is visible end to end without external credentials.
 */
@Service
public class EmailTemplateService {

    private static final Logger log = LoggerFactory.getLogger(EmailTemplateService.class);

    public void sendOrderStatusEmail(String recipientUserId, String status) {
        log.info("would send '{}' status email to user {}", status, recipientUserId);
    }
}
