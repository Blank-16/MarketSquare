package com.marketplace.catalog.listener;

import com.marketplace.catalog.event.ProductCatalogEvent;
import com.marketplace.common.config.RabbitConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/**
 * Consumes catalog domain events and would upsert/delete the corresponding Elasticsearch document.
 * Elasticsearch indexing is intentionally out of scope for this MVP; this listener is the seam
 * where a real search-sync worker plugs in without touching the catalog module itself.
 */
@Component
public class ProductSearchSyncListener {

    private static final Logger log = LoggerFactory.getLogger(ProductSearchSyncListener.class);

    @RabbitListener(queues = RabbitConfig.PRODUCT_SYNC_QUEUE)
    public void onCatalogEvent(ProductCatalogEvent event) {
        switch (event.eventType()) {
            case CREATED -> log.info("would index product {} in Elasticsearch", event.productId());
            case UPDATED -> log.info("would re-index product {} in Elasticsearch", event.productId());
            case DELETED -> log.info("would remove product {} from Elasticsearch", event.productId());
        }
    }
}
