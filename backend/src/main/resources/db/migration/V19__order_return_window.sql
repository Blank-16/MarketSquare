alter table orders add column delivered_at timestamptz;

update orders
set delivered_at = updated_at
where status in ('DELIVERED', 'RETURN_REQUESTED', 'RETURNED', 'REFUNDED');
