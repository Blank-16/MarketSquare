-- Create a fake user
INSERT INTO users (id, email, password_hash, role)
VALUES ('00000000-0000-0000-0000-000000000001', 'seller@artisan.local', '$2a$10$xyz', 'SELLER')
ON CONFLICT (id) DO NOTHING;

-- Create a fake seller referencing the user
INSERT INTO sellers (id, user_id, store_name, status)
VALUES ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Studio Kinto', 'APPROVED')
ON CONFLICT (id) DO NOTHING;

-- Insert two products for this seller (Category 1: Home & Living, Category 3: Art & Collectibles)
-- Seller ID is the seller table ID
INSERT INTO products (id, seller_id, category_id, title, description, price, stock_quantity, status)
VALUES 
('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Oatmeal Speckled Vase', 'Hand-thrown by Studio Kinto. Fired at high temperatures for durability. Each piece is unique.', 120.00, 10, 'PUBLISHED'),
('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Handcrafted Woven Basket', 'Minimalist woven basket, perfect for storage or decoration.', 85.00, 5, 'PUBLISHED')
ON CONFLICT (id) DO NOTHING;

-- Insert product images using the local public path
INSERT INTO product_images (product_id, url, display_order)
VALUES 
('11111111-1111-1111-1111-111111111111', '/images/pottery.jpg', 0),
('22222222-2222-2222-2222-222222222222', '/images/basket.jpg', 0);
