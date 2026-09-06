-- Create a fake user
INSERT INTO users (id, email, password_hash, role)
VALUES ('00000000-0000-0000-0000-000000000001', 'seller@artisan.local', '$2a$10$xyz', 'SELLER')
ON CONFLICT (id) DO NOTHING;

-- Create a fake seller referencing the user
INSERT INTO sellers (id, user_id, store_name, status)
VALUES ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Studio Kinto', 'APPROVED')
ON CONFLICT (id) DO NOTHING;

-- Insert products
INSERT INTO products (id, seller_id, category_id, title, description, price, stock_quantity, status)
VALUES 
('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Oatmeal Speckled Vase', 'Hand-thrown by Studio Kinto. Fired at high temperatures for durability. Each piece is unique.', 120.00, 10, 'PUBLISHED'),
('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Handcrafted Woven Basket', 'Minimalist woven basket, perfect for storage or decoration.', 85.00, 5, 'PUBLISHED'),
('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Linen Blend Cushion', 'A comfortable and aesthetic linen blend cushion for your living room.', 45.00, 20, 'PUBLISHED'),
('44444444-4444-4444-4444-444444444444', '00000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'Ceramic Serving Bowl', 'Large ceramic serving bowl, handcrafted with a matte finish.', 65.00, 15, 'PUBLISHED'),
('55555555-5555-5555-5555-555555555555', '00000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Woven Throw Blanket', 'Soft woven throw blanket in neutral tones.', 95.00, 8, 'PUBLISHED'),
('66666666-66666666-6666-666666666666', '00000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Textured Clay Planter', 'Minimalist clay planter, perfect for indoor plants.', 55.00, 12, 'PUBLISHED')
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, price = EXCLUDED.price;

-- Insert product images
INSERT INTO product_images (product_id, url, display_order)
VALUES 
('11111111-1111-1111-1111-111111111111', '/assets/frontend_assets/p_img1.png', 0),
('22222222-2222-2222-2222-222222222222', '/assets/frontend_assets/p_img2.png', 0),
('33333333-3333-3333-3333-333333333333', '/assets/frontend_assets/p_img3.png', 0),
('44444444-4444-4444-4444-444444444444', '/assets/frontend_assets/p_img4.png', 0),
('55555555-5555-5555-5555-555555555555', '/assets/frontend_assets/p_img5.png', 0),
('66666666-66666666-6666-666666666666', '/assets/frontend_assets/p_img6.png', 0)
ON CONFLICT DO NOTHING;
