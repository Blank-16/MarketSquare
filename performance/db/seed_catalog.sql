-- Synthetic catalog for database-level benchmarks. Deterministic, safe to re-run on an empty schema.
-- Parameters (psql -v): products (default 200000), sellers (default 500).
\if :{?products} \else \set products 200000 \endif
\if :{?sellers} \else \set sellers 500 \endif

select setseed(0.42);

insert into users (id, email, password_hash, role)
select gen_random_uuid(), 'seed-seller-' || g || '@example.test', 'x', 'SELLER'
from generate_series(1, :sellers) g
on conflict do nothing;

insert into sellers (id, user_id, store_name, status)
select gen_random_uuid(), u.id, 'Seed store ' || row_number() over (), 'APPROVED'
from users u where u.email like 'seed-seller-%';

with vocab as (
  select
    array['ceramic','linen','walnut','brass','indigo','woven','hand-thrown','glazed','oak','cotton','copper','stoneware',
          'felted','forged','dyed','carved','porcelain','wool','silver','gold','enamel','beeswax','hemp','bamboo','marble'] as adjectives,
    array['lamp','vase','bowl','blanket','earrings','ring','print','candle holder','cutting board','pendant','mug','plate',
          'cushion','basket','notebook','brush set','watercolor kit','pouch','mirror','tray'] as nouns,
    array['Solenne','Marlow','Tidewater','Aster','Kiln & Co','Harbor','Fernwood','Quill','Saltmarsh','Ondine'] as brands
), cats as (
  select array_agg(id) as ids from categories
), sel as (
  select array_agg(id) as ids from sellers where status = 'APPROVED'
)
insert into products (id, seller_id, category_id, title, description, price, stock_quantity, status, brand, created_at)
select
  gen_random_uuid(),
  sel.ids[1 + floor(random() * array_length(sel.ids, 1))::int],
  cats.ids[1 + floor(random() * array_length(cats.ids, 1))::int],
  initcap(v.adjectives[1 + floor(random() * 25)::int] || ' ' || v.adjectives[1 + floor(random() * 25)::int] || ' ' || v.nouns[1 + floor(random() * 20)::int]),
  repeat(v.adjectives[1 + floor(random() * 25)::int] || ' ' || v.nouns[1 + floor(random() * 20)::int] || ' made in small batches by an independent maker. ', 4),
  round((5 + random() * 495)::numeric, 2),
  floor(random() * 50)::int,
  case when random() < 0.9 then 'PUBLISHED' when random() < 0.5 then 'DRAFT' else 'ARCHIVED' end,
  v.brands[1 + floor(random() * 10)::int],
  now() - (random() * interval '730 days')
from generate_series(1, :products) g, vocab v, cats, sel;

-- A few rare terms so selective searches can be measured.
update products set title = title || ' obsidian' where id in (select id from products order by random() limit 40);

insert into product_variants (id, product_id, sku, name, price, stock_quantity)
select gen_random_uuid(), id, 'SKU-' || replace(id::text, '-', ''), 'Standard', price, stock_quantity from products;

insert into product_images (id, product_id, url, display_order)
select gen_random_uuid(), p.id, '/images/seed/' || p.id || '-' || n || '.webp', n
from products p, generate_series(0, 2) n;

analyze;
