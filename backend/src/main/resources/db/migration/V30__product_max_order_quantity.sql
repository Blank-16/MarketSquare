alter table products add column max_order_quantity integer check (max_order_quantity is null or max_order_quantity > 0);
