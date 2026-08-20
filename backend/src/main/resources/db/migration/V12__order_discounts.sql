alter table orders add column discount numeric(19,2) not null default 0;
alter table orders add column coupon_code varchar(40);
alter table orders add constraint chk_orders_discount check (discount >= 0 and discount <= total + discount);
