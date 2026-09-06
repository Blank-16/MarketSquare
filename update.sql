
    UPDATE products 
    SET title = 'Floral Off-Shoulder Top', description = 'A beautiful floral off-shoulder top for women, perfect for summer.', price = 35.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img1.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Pink Polo Shirt', description = 'Comfortable cotton pink polo shirt for men.', price = 40.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img2.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Kids Graphic T-Shirt', description = 'Cute and comfortable graphic tee for kids.', price = 20.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img3.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Denim Jacket', description = 'Classic blue denim jacket, a wardrobe staple.', price = 60.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img4.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Chino Pants', description = 'Slim fit chino pants for a smart casual look.', price = 45.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img5.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Summer Maxi Dress', description = 'Light and breezy maxi dress with floral patterns.', price = 55.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img6.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Athletic Shorts', description = 'Breathable running shorts with moisture-wicking technology.', price = 25.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img7.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Activewear Leggings', description = 'High-waisted leggings for yoga and workouts.', price = 30.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img8.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Unisex Classic Hoodie', description = 'Warm and cozy fleece pullover hoodie.', price = 50.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img9.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Oxford Button-Down', description = 'Crisp white Oxford shirt for business or casual wear.', price = 45.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img10.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s V-Neck Sweater', description = 'Soft knit v-neck sweater, perfect for layering.', price = 40.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img11.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Kids Denim Overalls', description = 'Durable and stylish denim overalls for children.', price = 35.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img12.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Crewneck T-Shirt', description = 'Premium cotton crewneck t-shirt in solid colors.', price = 15.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img13.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Leather Jacket', description = 'Faux leather moto jacket with zipper details.', price = 75.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img14.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Puffer Vest', description = 'Lightweight insulated puffer vest for chilly days.', price = 55.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img15.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s High-Rise Jeans', description = 'Classic straight-leg high-rise denim jeans.', price = 65.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img16.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Kids Puffer Jacket', description = 'Warm winter puffer jacket with hood for kids.', price = 45.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img17.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Slim Fit Jeans', description = 'Everyday slim fit denim jeans in dark wash.', price = 50.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img18.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Pleated Skirt', description = 'Elegant midi-length pleated skirt.', price = 40.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img19.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Unisex Striped Sweater', description = 'Cozy knit sweater with classic stripes.', price = 45.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img20.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Wrap Dress', description = 'Flattering wrap dress suitable for any occasion.', price = 55.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img21.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Casual Blazer', description = 'Unstructured blazer for a relaxed professional look.', price = 85.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img22.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Kids Cotton Pajamas', description = 'Soft and breathable 2-piece pajama set.', price = 25.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img23.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Trench Coat', description = 'Classic double-breasted trench coat.', price = 90.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img24.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Swim Trunks', description = 'Quick-dry swim trunks with mesh lining.', price = 30.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img25.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Cardigan', description = 'Button-up knit cardigan sweater.', price = 35.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img26.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Cargo Pants', description = 'Durable cargo pants with multiple pockets.', price = 45.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img27.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Kids Raincoat', description = 'Waterproof raincoat with playful patterns.', price = 30.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img28.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Silk Blouse', description = 'Elegant silk button-up blouse.', price = 60.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img29.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s V-Neck T-Shirt', description = 'Comfortable everyday v-neck tee.', price = 15.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img30.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Denim Shorts', description = 'Classic cut-off denim shorts.', price = 35.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img31.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Unisex Windbreaker', description = 'Lightweight zip-up windbreaker jacket.', price = 45.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img32.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Cashmere Sweater', description = 'Luxuriously soft cashmere crewneck.', price = 120.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img33.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Flannel Shirt', description = 'Plaid flannel shirt, perfect for fall.', price = 40.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img34.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Kids Winter Beanie', description = 'Warm knit beanie with pom-pom.', price = 15.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img35.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Wide-Leg Pants', description = 'Comfortable and flowy wide-leg trousers.', price = 50.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img36.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Linen Shirt', description = 'Breathable linen shirt for warm weather.', price = 45.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img37.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Puffer Coat', description = 'Long insulated puffer coat for severe cold.', price = 110.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img38.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Kids Graphic Sweatshirt', description = 'Cozy sweatshirt with fun graphics.', price = 25.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img39.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Jogger Pants', description = 'Comfortable fleece jogger pants.', price = 35.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img40.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Maxi Skirt', description = 'Boho-style tiered maxi skirt.', price = 40.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img41.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Unisex Beanie', description = 'Classic knit beanie in neutral colors.', price = 15.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img42.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Tunic Top', description = 'Flowy tunic top, great with leggings.', price = 30.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img43.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Men''s Board Shorts', description = 'Performance board shorts for surfing.', price = 35.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img44.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Kids Party Dress', description = 'Sparkly dress for special occasions.', price = 40.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img45.png' LIMIT 1
    );
    
    UPDATE products 
    SET title = 'Women''s Satin Cami', description = 'Elegant satin camisole top.', price = 25.0
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img46.png' LIMIT 1
    );
    