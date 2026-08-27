-- Loaded only by the local Docker Compose profile. Production Flyway locations exclude demo data.

insert into users (id, email, password_hash, role)
values
    ('c0000000-0000-4000-8000-000000000001', 'buyer@demo.marketsquare.local', '$2b$12$zLOzZ8PxKdTx6wFPoK61Duw81NkZMEHVHpVgdwAbfgq26lsjmpGmu', 'BUYER'),
    ('c0000000-0000-4000-8000-000000000002', 'admin@demo.marketsquare.local', '$2b$12$zLOzZ8PxKdTx6wFPoK61Duw81NkZMEHVHpVgdwAbfgq26lsjmpGmu', 'ADMIN'),
    ('c0000000-0000-4000-8000-000000000003', 'owner@demo.marketsquare.local', '$2b$12$zLOzZ8PxKdTx6wFPoK61Duw81NkZMEHVHpVgdwAbfgq26lsjmpGmu', 'SUPER_ADMIN'),
    ('c1000000-0000-4000-8000-000000000001', 'hearth@demo.marketsquare.local', '$2b$12$zLOzZ8PxKdTx6wFPoK61Duw81NkZMEHVHpVgdwAbfgq26lsjmpGmu', 'SELLER'),
    ('c1000000-0000-4000-8000-000000000002', 'northstar@demo.marketsquare.local', '$2b$12$zLOzZ8PxKdTx6wFPoK61Duw81NkZMEHVHpVgdwAbfgq26lsjmpGmu', 'SELLER'),
    ('c1000000-0000-4000-8000-000000000003', 'aurelia@demo.marketsquare.local', '$2b$12$zLOzZ8PxKdTx6wFPoK61Duw81NkZMEHVHpVgdwAbfgq26lsjmpGmu', 'SELLER'),
    ('c1000000-0000-4000-8000-000000000004', 'silverline@demo.marketsquare.local', '$2b$12$zLOzZ8PxKdTx6wFPoK61Duw81NkZMEHVHpVgdwAbfgq26lsjmpGmu', 'SELLER'),
    ('c1000000-0000-4000-8000-000000000005', 'canvas@demo.marketsquare.local', '$2b$12$zLOzZ8PxKdTx6wFPoK61Duw81NkZMEHVHpVgdwAbfgq26lsjmpGmu', 'SELLER'),
    ('c1000000-0000-4000-8000-000000000006', 'makers@demo.marketsquare.local', '$2b$12$zLOzZ8PxKdTx6wFPoK61Duw81NkZMEHVHpVgdwAbfgq26lsjmpGmu', 'SELLER')
on conflict do nothing;

insert into sellers (id, user_id, store_name, status, average_rating, total_orders)
values
    ('b1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'Hearth & Haven', 'APPROVED', 4.82, 1842),
    ('b1000000-0000-4000-8000-000000000002', 'c1000000-0000-4000-8000-000000000002', 'Northstar Living', 'APPROVED', 4.76, 1267),
    ('b1000000-0000-4000-8000-000000000003', 'c1000000-0000-4000-8000-000000000003', 'Aurelia Atelier', 'APPROVED', 4.91, 2318),
    ('b1000000-0000-4000-8000-000000000004', 'c1000000-0000-4000-8000-000000000004', 'Silverline Studio', 'APPROVED', 4.69, 978),
    ('b1000000-0000-4000-8000-000000000005', 'c1000000-0000-4000-8000-000000000005', 'Canvas & Clay', 'APPROVED', 4.88, 1544),
    ('b1000000-0000-4000-8000-000000000006', 'c1000000-0000-4000-8000-000000000006', 'Maker''s Corner', 'APPROVED', 4.73, 1126)
on conflict do nothing;

create temporary table demo_catalog_seed (
    product_id uuid primary key,
    seller_id uuid not null,
    category_id uuid not null,
    sort_order integer not null,
    sku_prefix varchar(32) not null,
    title varchar(255) not null,
    description text not null,
    brand varchar(120) not null,
    image_url text not null,
    option_name varchar(80) not null,
    variant_a varchar(160) not null,
    variant_a_price numeric(19,2) not null,
    variant_a_compare_at numeric(19,2) not null,
    variant_a_stock integer not null,
    variant_b varchar(160) not null,
    variant_b_price numeric(19,2) not null,
    variant_b_compare_at numeric(19,2) not null,
    variant_b_stock integer not null
) on commit drop;

insert into demo_catalog_seed
values
    ('a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 1, 'HOME-LAMP-01', 'Sculpted Ceramic Table Lamp', 'A hand-finished ceramic table lamp with a softly textured base and a warm linen shade for bedside tables or reading corners.', 'Solenne Home', '/images/catalog/ceramic-lamp.webp', 'Finish', 'Ivory', 79.00, 99.00, 18, 'Sage', 84.00, 105.00, 14),
    ('a1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', 2, 'HOME-LAMP-02', 'Linen Shade Bedside Lamp', 'A compact ceramic bedside lamp that casts an even ambient glow through its woven linen shade.', 'Northstar Living', '/images/catalog/ceramic-lamp.webp', 'Shade color', 'Oat', 64.00, 82.00, 22, 'Ivory', 69.00, 88.00, 17),
    ('a1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 3, 'HOME-LAMP-03', 'Curved Accent Lamp', 'A sculptural accent lamp with a curved stoneware silhouette, stable weighted base, and soft-touch inline switch.', 'Hearthform', '/images/catalog/ceramic-lamp.webp', 'Size', 'Compact', 92.00, 119.00, 11, 'Tall', 108.00, 139.00, 9),
    ('a1000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 4, 'HOME-COOK-01', 'Tri-Ply Stainless Cookware Set', 'Responsive tri-ply cookware with stay-cool handles, measurement marks, and induction-ready bases for everyday cooking.', 'Culina Forge', '/images/catalog/cookware-set.webp', 'Set size', '7 piece', 149.00, 189.00, 16, '10 piece', 219.00, 269.00, 12),
    ('a1000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', 5, 'HOME-COOK-02', 'Ceramic-Coated Cookware Set', 'Low-oil ceramic-coated pans and saucepans with tempered lids and comfortable handles for weeknight meals.', 'Northstar Kitchen', '/images/catalog/cookware-set.webp', 'Set size', '8 piece', 129.00, 165.00, 19, '10 piece', 169.00, 215.00, 13),
    ('a1000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 6, 'HOME-COOK-03', 'Everyday Saucepan Collection', 'Balanced stainless saucepans with snug-fitting lids, rolled pouring rims, and dishwasher-safe construction.', 'Culina Forge', '/images/catalog/cookware-set.webp', 'Set size', '2 piece', 74.00, 94.00, 26, '3 piece', 96.00, 124.00, 18),
    ('a1000000-0000-4000-8000-000000000007', 'b1000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', 7, 'HOME-BED-01', 'Organic Cotton Duvet Set', 'Breathable organic cotton percale with a crisp hand feel, hidden button closure, and two matching pillow shams.', 'Northstar Textiles', '/images/catalog/organic-bedding.webp', 'Size', 'Queen', 89.00, 119.00, 24, 'King', 109.00, 145.00, 18),
    ('a1000000-0000-4000-8000-000000000008', 'b1000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 8, 'HOME-BED-02', 'Washed Linen Sheet Set', 'Naturally breathable linen sheets, garment washed for softness and finished with deep fitted-sheet pockets.', 'Hearthloom', '/images/catalog/organic-bedding.webp', 'Size', 'Full', 112.00, 149.00, 15, 'Queen', 139.00, 179.00, 13),
    ('a1000000-0000-4000-8000-000000000009', 'b1000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', 9, 'HOME-BED-03', 'Cloud-Stitch Cotton Quilt', 'A lightweight cotton quilt with channel stitching and a soft washed finish for comfortable year-round layering.', 'Northstar Textiles', '/images/catalog/organic-bedding.webp', 'Size', 'Twin', 98.00, 129.00, 20, 'Queen', 128.00, 165.00, 16),
    ('a1000000-0000-4000-8000-000000000010', 'b1000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 10, 'HOME-BED-04', 'Textured Bed Cover Set', 'A woven cotton bed cover with subtle tonal texture, clean tailored edges, and coordinated pillow covers.', 'Hearthloom', '/images/catalog/organic-bedding.webp', 'Size', 'Queen', 84.00, 109.00, 21, 'King', 104.00, 139.00, 15),

    ('a2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000003', '22222222-2222-2222-2222-222222222222', 11, 'JEWEL-HOOP-01', 'Hammered Gold Hoop Earrings', 'Lightweight gold-vermeil hoops with a hand-hammered surface that catches light without feeling oversized.', 'Aurelia Atelier', '/images/catalog/gold-hoops.webp', 'Size', 'Small', 36.00, 45.00, 30, 'Large', 42.00, 54.00, 22),
    ('a2000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000003', '22222222-2222-2222-2222-222222222222', 12, 'JEWEL-HOOP-02', 'Sculpted Huggie Hoop Earrings', 'Close-fitting sculpted hoops with a secure hinged closure and a smooth, skin-friendly polished finish.', 'Aurelia Atelier', '/images/catalog/gold-hoops.webp', 'Finish', 'Polished', 29.00, 38.00, 34, 'Brushed', 34.00, 44.00, 27),
    ('a2000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000004', '22222222-2222-2222-2222-222222222222', 13, 'JEWEL-HOOP-03', 'Oval Gold Statement Hoops', 'Elongated oval hoops with balanced proportions and a hollow construction for all-day comfort.', 'Silverline Studio', '/images/catalog/gold-hoops.webp', 'Size', 'Medium', 44.00, 58.00, 21, 'Oversized', 52.00, 68.00, 16),
    ('a2000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000003', '22222222-2222-2222-2222-222222222222', 14, 'JEWEL-NECK-01', 'Layered Moonstone Necklace', 'Two fine vermeil chains and a luminous moonstone pendant arranged for an effortless layered look.', 'Aurelia Atelier', '/images/catalog/layered-necklace.webp', 'Length', '16 inch', 58.00, 74.00, 19, '18 inch', 64.00, 82.00, 17),
    ('a2000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000003', '22222222-2222-2222-2222-222222222222', 15, 'JEWEL-NECK-02', 'Fine Chain Pendant Necklace', 'A delicate adjustable chain paired with a minimal drop pendant for everyday wear and easy layering.', 'Aurelia Atelier', '/images/catalog/layered-necklace.webp', 'Finish', 'Gold vermeil', 49.00, 62.00, 25, 'Rose vermeil', 55.00, 69.00, 18),
    ('a2000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000003', '22222222-2222-2222-2222-222222222222', 16, 'JEWEL-NECK-03', 'Mixed-Link Layering Necklace', 'A refined combination of cable and paperclip links with an adjustable lobster clasp and polished finish.', 'Aurelia Atelier', '/images/catalog/layered-necklace.webp', 'Length', '18 inch', 72.00, 92.00, 14, '20 inch', 78.00, 99.00, 11),
    ('a2000000-0000-4000-8000-000000000007', 'b1000000-0000-4000-8000-000000000004', '22222222-2222-2222-2222-222222222222', 17, 'JEWEL-CUFF-01', 'Blue Quartz Open Cuff', 'A sterling-silver open cuff set with faceted blue quartz and shaped for a comfortable, balanced fit.', 'Silverline Studio', '/images/catalog/silver-cuff.webp', 'Wrist size', 'Small', 68.00, 86.00, 17, 'Medium', 74.00, 94.00, 15),
    ('a2000000-0000-4000-8000-000000000008', 'b1000000-0000-4000-8000-000000000004', '22222222-2222-2222-2222-222222222222', 18, 'JEWEL-CUFF-02', 'Sterling Wave Cuff Bracelet', 'A fluid sterling-silver cuff with softened edges and a subtle wave profile inspired by moving water.', 'Silverline Studio', '/images/catalog/silver-cuff.webp', 'Wrist size', 'Petite', 54.00, 69.00, 23, 'Standard', 59.00, 76.00, 20),
    ('a2000000-0000-4000-8000-000000000009', 'b1000000-0000-4000-8000-000000000004', '22222222-2222-2222-2222-222222222222', 19, 'JEWEL-CUFF-03', 'Midnight Crystal Cuff', 'A polished silver cuff featuring deep blue crystal accents and a flexible opening for a secure fit.', 'Silverline Studio', '/images/catalog/silver-cuff.webp', 'Wrist size', 'Small', 79.00, 99.00, 12, 'Medium', 86.00, 109.00, 10),
    ('a2000000-0000-4000-8000-000000000010', 'b1000000-0000-4000-8000-000000000004', '22222222-2222-2222-2222-222222222222', 20, 'JEWEL-CUFF-04', 'Minimal Silver Cuff', 'A clean, mirror-polished cuff with a softly squared profile that works alone or in a bracelet stack.', 'Silverline Studio', '/images/catalog/silver-cuff.webp', 'Width', 'Narrow', 46.00, 59.00, 28, 'Wide', 52.00, 66.00, 19),

    ('a3000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000005', '33333333-3333-3333-3333-333333333333', 21, 'ART-PRINT-01', 'Bauhaus Geometry Framed Print', 'An archival geometric art print in warm modernist tones, mounted behind clear acrylic in a slim wood frame.', 'Canvas & Clay Editions', '/images/catalog/geometric-art.webp', 'Size', '12 x 16 inch', 68.00, 86.00, 16, '18 x 24 inch', 92.00, 118.00, 12),
    ('a3000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000004', '33333333-3333-3333-3333-333333333333', 22, 'ART-PRINT-02', 'Desert Forms Abstract Print', 'Layered desert-inspired forms printed with pigment inks on heavyweight matte art paper and framed to order.', 'Silverline Editions', '/images/catalog/geometric-art.webp', 'Size', '12 x 16 inch', 74.00, 94.00, 15, '18 x 24 inch', 99.00, 126.00, 10),
    ('a3000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000005', '33333333-3333-3333-3333-333333333333', 23, 'ART-PRINT-03', 'Mid-Century Color Study', 'A balanced study of shape and color reproduced on museum-grade paper with a warm natural-wood frame.', 'Canvas & Clay Editions', '/images/catalog/geometric-art.webp', 'Size', '11 x 14 inch', 62.00, 79.00, 18, '16 x 20 inch', 88.00, 112.00, 13),
    ('a3000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000005', '33333333-3333-3333-3333-333333333333', 24, 'ART-PRINT-04', 'Modern Grid Gallery Print', 'Crisp architectural lines and soft neutral fields printed with fade-resistant inks for a calm gallery wall.', 'Canvas & Clay Editions', '/images/catalog/geometric-art.webp', 'Frame', 'Natural oak', 55.00, 72.00, 20, 'Matte black', 78.00, 98.00, 14),
    ('a3000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000005', '33333333-3333-3333-3333-333333333333', 25, 'ART-CLAY-01', 'Hand-Built Terracotta Figure', 'A hand-built terracotta figure with subtle tool marks and a matte mineral finish; each piece has natural variation.', 'Canvas & Clay Objects', '/images/catalog/terracotta-sculpture.webp', 'Size', 'Compact', 84.00, 108.00, 9, 'Tall', 112.00, 142.00, 7),
    ('a3000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000005', '33333333-3333-3333-3333-333333333333', 26, 'ART-CLAY-02', 'Modernist Clay Sculpture', 'An abstract hand-shaped sculpture made in small batches and sealed with a tactile low-sheen finish.', 'Canvas & Clay Objects', '/images/catalog/terracotta-sculpture.webp', 'Finish', 'Sandstone', 96.00, 122.00, 8, 'Umber', 104.00, 132.00, 8),
    ('a3000000-0000-4000-8000-000000000007', 'b1000000-0000-4000-8000-000000000005', '33333333-3333-3333-3333-333333333333', 27, 'ART-CLAY-03', 'Abstract Arch Sculpture', 'A freestanding ceramic arch with a softly irregular surface designed for shelves, consoles, and curated displays.', 'Canvas & Clay Objects', '/images/catalog/terracotta-sculpture.webp', 'Size', 'Small', 78.00, 99.00, 11, 'Large', 104.00, 134.00, 6),
    ('a3000000-0000-4000-8000-000000000008', 'b1000000-0000-4000-8000-000000000005', '33333333-3333-3333-3333-333333333333', 28, 'ART-BOT-01', 'Pressed Botanical Print Trio', 'Three archival botanical studies with deckled-look mats and coordinated solid-wood frames ready to hang.', 'Field Notes Studio', '/images/catalog/botanical-print-set.webp', 'Size', '8 x 10 inch', 72.00, 92.00, 17, '11 x 14 inch', 98.00, 124.00, 12),
    ('a3000000-0000-4000-8000-000000000009', 'b1000000-0000-4000-8000-000000000005', '33333333-3333-3333-3333-333333333333', 29, 'ART-BOT-02', 'Vintage Herbarium Wall Set', 'Vintage-inspired herbarium illustrations printed on softly textured stock for a timeless study or kitchen wall.', 'Field Notes Studio', '/images/catalog/botanical-print-set.webp', 'Set size', '2 prints', 64.00, 82.00, 21, '3 prints', 88.00, 112.00, 14),
    ('a3000000-0000-4000-8000-000000000010', 'b1000000-0000-4000-8000-000000000005', '33333333-3333-3333-3333-333333333333', 30, 'ART-BOT-03', 'Wildflower Study Print Set', 'A coordinated set of delicate wildflower studies made with archival pigment inks and responsibly sourced frames.', 'Field Notes Studio', '/images/catalog/botanical-print-set.webp', 'Frame', 'Natural wood', 59.00, 76.00, 19, 'Matte black', 82.00, 104.00, 13),

    ('a4000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000006', '44444444-4444-4444-4444-444444444444', 31, 'CRAFT-PAINT-01', 'Professional Watercolor Starter Kit', 'A complete watercolor kit with high-pigment pans, mixed-shape brushes, palette, paper, and a reusable storage case.', 'Maker''s Corner', '/images/catalog/watercolor-kit.webp', 'Palette', '12 color', 54.00, 69.00, 24, '24 color', 68.00, 86.00, 18),
    ('a4000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000006', '44444444-4444-4444-4444-444444444444', 32, 'CRAFT-PAINT-02', 'Travel Watercolor Field Set', 'A portable watercolor set with refillable pans, water brush, mixing wells, and compact cold-press paper block.', 'Maker''s Corner', '/images/catalog/watercolor-kit.webp', 'Kit', 'Compact', 38.00, 49.00, 29, 'Expanded', 46.00, 59.00, 21),
    ('a4000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000005', '44444444-4444-4444-4444-444444444444', 33, 'CRAFT-PAINT-03', 'Botanical Watercolor Kit', 'Curated greens, earth tones, detail brushes, and practice sheets for painting leaves, stems, and flowers.', 'Field Notes Studio', '/images/catalog/watercolor-kit.webp', 'Grade', 'Student', 44.00, 56.00, 22, 'Artist', 58.00, 74.00, 15),
    ('a4000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000002', '44444444-4444-4444-4444-444444444444', 34, 'CRAFT-YARN-01', 'Extra-Fine Merino Yarn Bundle', 'Soft extra-fine merino yarn with even twist and coordinated neutrals for garments, accessories, and colorwork.', 'Northstar Fibres', '/images/catalog/merino-yarn.webp', 'Bundle', '4 skeins', 42.00, 54.00, 25, '6 skeins', 58.00, 74.00, 18),
    ('a4000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000006', '44444444-4444-4444-4444-444444444444', 35, 'CRAFT-YARN-02', 'Naturally Dyed Wool Yarn Set', 'Small-batch wool yarn dyed in complementary botanical shades with enough yardage for versatile colorwork projects.', 'Maker''s Corner', '/images/catalog/merino-yarn.webp', 'Bundle', '6 skeins', 58.00, 74.00, 17, '8 skeins', 72.00, 92.00, 13),
    ('a4000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000006', '44444444-4444-4444-4444-444444444444', 36, 'CRAFT-YARN-03', 'Chunky Merino Project Pack', 'Plush chunky merino yarn bundled by project size, with care guidance and a simple textured stitch pattern.', 'Maker''s Corner', '/images/catalog/merino-yarn.webp', 'Project', 'Throw', 64.00, 82.00, 16, 'Blanket', 86.00, 109.00, 10),
    ('a4000000-0000-4000-8000-000000000007', 'b1000000-0000-4000-8000-000000000006', '44444444-4444-4444-4444-444444444444', 37, 'CRAFT-LEATH-01', 'Complete Leathercraft Tool Kit', 'A bench-ready set of stitching, punching, cutting, burnishing, and edge-finishing tools in a fitted roll.', 'Maker''s Corner', '/images/catalog/leathercraft-kit.webp', 'Kit', 'Essentials', 89.00, 114.00, 14, 'Deluxe', 119.00, 149.00, 9),
    ('a4000000-0000-4000-8000-000000000008', 'b1000000-0000-4000-8000-000000000006', '44444444-4444-4444-4444-444444444444', 38, 'CRAFT-LEATH-02', 'Hand-Stitching Leather Set', 'Pricking irons, waxed thread, needles, groover, and edge tools selected for clean, consistent saddle stitching.', 'Maker''s Corner', '/images/catalog/leathercraft-kit.webp', 'Kit', 'Starter', 52.00, 66.00, 20, 'Studio', 69.00, 88.00, 14),
    ('a4000000-0000-4000-8000-000000000009', 'b1000000-0000-4000-8000-000000000006', '44444444-4444-4444-4444-444444444444', 39, 'CRAFT-LEATH-03', 'Edge Finishing Tool Set', 'Precision bevelers, burnishers, applicators, and polishing cloths for smooth professional leather edges.', 'Maker''s Corner', '/images/catalog/leathercraft-kit.webp', 'Set size', '5 piece', 46.00, 59.00, 23, '8 piece', 62.00, 79.00, 16),
    ('a4000000-0000-4000-8000-000000000010', 'b1000000-0000-4000-8000-000000000006', '44444444-4444-4444-4444-444444444444', 40, 'CRAFT-LEATH-04', 'Vegetable-Tanned Leather Pack', 'Smooth vegetable-tanned leather panels selected for wallets, cardholders, small goods, and practice pieces.', 'Maker''s Corner', '/images/catalog/leathercraft-kit.webp', 'Panel size', 'A5', 34.00, 44.00, 27, 'A4', 48.00, 62.00, 19);

insert into products (
    id, seller_id, category_id, title, description, brand, price, stock_quantity, status, created_at, updated_at
)
select
    product_id,
    seller_id,
    category_id,
    title,
    description,
    brand,
    least(variant_a_price, variant_b_price),
    variant_a_stock + variant_b_stock,
    'PUBLISHED',
    now() - ((41 - sort_order) * interval '3 hours'),
    now() - ((41 - sort_order) * interval '3 hours')
from demo_catalog_seed
on conflict do nothing;

insert into product_images (id, product_id, url, display_order)
select
    uuid_generate_v5(uuid_ns_url(), 'marketsquare:image:' || product_id::text),
    product_id,
    image_url,
    0
from demo_catalog_seed
on conflict do nothing;

insert into product_variants (
    id, product_id, sku, name, price, compare_at_price, stock_quantity
)
select
    uuid_generate_v5(uuid_ns_url(), 'marketsquare:variant:' || product_id::text || ':a'),
    product_id,
    sku_prefix || '-A',
    variant_a,
    variant_a_price,
    variant_a_compare_at,
    variant_a_stock
from demo_catalog_seed
union all
select
    uuid_generate_v5(uuid_ns_url(), 'marketsquare:variant:' || product_id::text || ':b'),
    product_id,
    sku_prefix || '-B',
    variant_b,
    variant_b_price,
    variant_b_compare_at,
    variant_b_stock
from demo_catalog_seed
on conflict do nothing;

insert into product_variant_attributes (variant_id, attribute_name, attribute_value)
select
    uuid_generate_v5(uuid_ns_url(), 'marketsquare:variant:' || product_id::text || ':a'),
    option_name,
    variant_a
from demo_catalog_seed
union all
select
    uuid_generate_v5(uuid_ns_url(), 'marketsquare:variant:' || product_id::text || ':b'),
    option_name,
    variant_b
from demo_catalog_seed
on conflict do nothing;
