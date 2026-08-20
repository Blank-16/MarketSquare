alter table order_items add column variant_id uuid references product_variants(id);
alter table order_items add column title_snapshot varchar(255);
alter table order_items add column sku_snapshot varchar(80);

update order_items oi
set title_snapshot = p.title
from products p
where p.id = oi.product_id;

alter table order_items alter column title_snapshot set not null;
create index idx_order_items_variant on order_items(variant_id);
