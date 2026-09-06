-- Create users
INSERT INTO users (id, email, password_hash, role) VALUES 
('b0000000-0000-0000-0000-000000000001', 'seller2@artisan.local', '$2a$10$xyz', 'SELLER'),
('c0000000-0000-0000-0000-000000000001', 'seller3@artisan.local', '$2a$10$xyz', 'SELLER'),
('d0000000-0000-0000-0000-000000000001', 'seller4@artisan.local', '$2a$10$xyz', 'SELLER')
ON CONFLICT DO NOTHING;

-- Create sellers
INSERT INTO sellers (id, user_id, store_name, status) VALUES 
('b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'Ceramic Studio', 'APPROVED'),
('c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Lumina Jewelry', 'APPROVED'),
('d0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000001', 'Modernist Arts', 'APPROVED')
ON CONFLICT DO NOTHING;

-- Insert the 4 products
INSERT INTO products (id, seller_id, category_id, title, description, price, stock_quantity, status) VALUES 
('e0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Minimalist Ceramic Vase', 'Hand-thrown minimalist ceramic vase with an organic shape and matte white glaze. Perfect for dried flowers or as a standalone centerpiece.', 145.00, 15, 'PUBLISHED'),
('e0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '18k Gold Essential Hoops', 'Elegant, timeless gold hoop earrings handcrafted from solid 18k gold. Designed for everyday wear with a secure latch back.', 250.00, 20, 'PUBLISHED'),
('e0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Abstract Ocean Canvas', 'A striking modern abstract painting featuring deep oceanic blues and brilliant gold leaf accents. Original acrylic on stretched canvas.', 850.00, 1, 'PUBLISHED'),
('e0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444', 'Pro Watercolor Paint Set', 'Professional-grade watercolor half-pan set inside a durable metal tin. Features 24 highly pigmented colors and a traveling brush.', 110.00, 30, 'PUBLISHED')
ON CONFLICT DO NOTHING;

-- Insert product images
INSERT INTO product_images (product_id, url, display_order) VALUES 
('e0000000-0000-0000-0000-000000000001', '/assets/frontend_assets/ceramic_vase.jpg', 0),
('e0000000-0000-0000-0000-000000000002', '/assets/frontend_assets/gold_earrings.jpg', 0),
('e0000000-0000-0000-0000-000000000003', '/assets/frontend_assets/abstract_painting.jpg', 0),
('e0000000-0000-0000-0000-000000000004', '/assets/frontend_assets/watercolor_set.jpg', 0)
ON CONFLICT DO NOTHING;
