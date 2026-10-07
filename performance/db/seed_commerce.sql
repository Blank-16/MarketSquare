-- Synthetic buyers, orders, order items and reviews on top of seed_catalog.sql.
-- Parameters (psql -v): orders (default 300000), buyers (default 20000), reviews (default 200000).
\if :{?orders} \else \set orders 300000 \endif
\if :{?buyers} \else \set buyers 20000 \endif
\if :{?reviews} \else \set reviews 200000 \endif

select setseed(0.17);

insert into users (id, email, password_hash, role)
select gen_random_uuid(), 'seed-buyer-' || g || '@example.test', 'x', 'BUYER'
from generate_series(1, :buyers) g;

create temp table seed_buyers as
select id, row_number() over () as n from users where email like 'seed-buyer-%';
create unique index on seed_buyers (n);

create temp table seed_sellers as
select id, row_number() over (order by id) as n from sellers where status = 'APPROVED';
create unique index on seed_sellers (n);

-- Order volume is skewed: a few buyers order a lot (square of a uniform draw).
insert into orders (id, buyer_id, status, total, stripe_payment_intent_id, created_at, updated_at,
                    shipping_fee, currency, discount)
select gen_random_uuid(),
       b.id,
       case when r < 0.60 then 'DELIVERED' when r < 0.70 then 'CONFIRMED' when r < 0.80 then 'SHIPPED'
            when r < 0.90 then 'CANCELLED' else 'PENDING' end,
       round((10 + random() * 300)::numeric, 2),
       case when r >= 0.90 and random() < 0.3 then null else 'cs_' || md5(random()::text) end,
       now() - (random() * interval '730 days'),
       now(),
       5.99, 'USD', 0
from (select random() as r, 1 + floor(power(random(), 2) * :buyers)::int as buyer_n
      from generate_series(1, :orders)) o
         join seed_buyers b on b.n = o.buyer_n;

-- One to five items per order. The product draw is skewed, so a handful of products and sellers
-- account for a large share of items. Random numbers are computed in a subquery so every row gets
-- its own draw.
create temp table seed_products as
select id, seller_id, price, title, row_number() over (order by id) as n
from products
where status = 'PUBLISHED';
create unique index on seed_products (n);

insert into order_items (id, order_id, product_id, seller_id, unit_price, quantity, variant_id,
                         title_snapshot, sku_snapshot)
select gen_random_uuid(), d.order_id, p.id, p.seller_id, p.price, d.quantity, null, p.title, 'SKU'
from (select o.id                                                                       as order_id,
             1 + floor(random() * 3)::int                                               as quantity,
             1 + floor(power(random(), 2) * (select count(*) from seed_products))::int as product_n
      from orders o
               cross join lateral generate_series(1, 1 + (abs(('x' || substr(o.id::text, 1, 8))::bit(32)::int) % 5))) d
         join seed_products p on p.n = d.product_n;

insert into reviews (id, product_id, buyer_id, order_item_id, rating, comment, verified_purchase,
                     moderation_status, created_at)
select gen_random_uuid(), i.product_id, o.buyer_id, i.id, 1 + floor(random() * 5)::int, 'Seeded review', true,
       case when random() < 0.85 then 'APPROVED' else 'PENDING' end,
       now() - (random() * interval '700 days')
from (select * from order_items order by random() limit :reviews) i
         join orders o on o.id = i.order_id;

analyze;
