alter table orders drop constraint if exists orders_status_check;
alter table orders add constraint orders_status_check check (status in (
    'PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED',
    'CANCELLED', 'RETURN_REQUESTED', 'RETURNED', 'REFUNDED'
));
alter table orders add column shipping_fee numeric(19,2) not null default 0;
alter table orders add column currency char(3) not null default 'USD';
alter table orders add column shipping_method varchar(20);
alter table orders add column shipping_name varchar(160);
alter table orders add column shipping_address text;
alter table orders add column tracking_number varchar(120);

alter table payments drop constraint if exists payments_status_check;
alter table payments add constraint payments_status_check check (status in ('CREATED', 'CAPTURED', 'FAILED', 'REFUNDED'));
alter table payments add column payment_intent_id varchar(255);
alter table payments add column presentment_amount bigint;
alter table payments add column presentment_currency char(3);
alter table payments add column stripe_refund_id varchar(255);
create unique index uk_payments_order on payments(order_id);
