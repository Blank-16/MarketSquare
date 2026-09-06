
DO $$
DECLARE
    prod_ids UUID[];
BEGIN
    SELECT array_agg(id) INTO prod_ids FROM products;

    UPDATE products 
    SET title = 'Women Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 100
    WHERE id = prod_ids[1];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img1.png'
    WHERE product_id = prod_ids[1];
    
    UPDATE products 
    SET title = 'Men Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 200
    WHERE id = prod_ids[2];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img2_1.png'
    WHERE product_id = prod_ids[2];
    
    UPDATE products 
    SET title = 'Girls Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 220
    WHERE id = prod_ids[3];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img3.png'
    WHERE product_id = prod_ids[3];
    
    UPDATE products 
    SET title = 'Men Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 110
    WHERE id = prod_ids[4];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img4.png'
    WHERE product_id = prod_ids[4];
    
    UPDATE products 
    SET title = 'Women Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 130
    WHERE id = prod_ids[5];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img5.png'
    WHERE product_id = prod_ids[5];
    
    UPDATE products 
    SET title = 'Girls Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 140
    WHERE id = prod_ids[6];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img6.png'
    WHERE product_id = prod_ids[6];
    
    UPDATE products 
    SET title = 'Men Tapered Fit Flat-Front Trousers', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 190
    WHERE id = prod_ids[7];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img7.png'
    WHERE product_id = prod_ids[7];
    
    UPDATE products 
    SET title = 'Men Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 140
    WHERE id = prod_ids[8];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img8.png'
    WHERE product_id = prod_ids[8];
    
    UPDATE products 
    SET title = 'Girls Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 100
    WHERE id = prod_ids[9];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img9.png'
    WHERE product_id = prod_ids[9];
    
    UPDATE products 
    SET title = 'Men Tapered Fit Flat-Front Trousers', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 110
    WHERE id = prod_ids[10];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img10.png'
    WHERE product_id = prod_ids[10];
    
    UPDATE products 
    SET title = 'Men Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 120
    WHERE id = prod_ids[11];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img11.png'
    WHERE product_id = prod_ids[11];
    
    UPDATE products 
    SET title = 'Men Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 150
    WHERE id = prod_ids[12];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img12.png'
    WHERE product_id = prod_ids[12];
    
    UPDATE products 
    SET title = 'Women Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 130
    WHERE id = prod_ids[13];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img13.png'
    WHERE product_id = prod_ids[13];
    
    UPDATE products 
    SET title = 'Boy Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 160
    WHERE id = prod_ids[14];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img14.png'
    WHERE product_id = prod_ids[14];
    
    UPDATE products 
    SET title = 'Men Tapered Fit Flat-Front Trousers', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 140
    WHERE id = prod_ids[15];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img15.png'
    WHERE product_id = prod_ids[15];
    
    UPDATE products 
    SET title = 'Girls Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 170
    WHERE id = prod_ids[16];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img16.png'
    WHERE product_id = prod_ids[16];
    
    UPDATE products 
    SET title = 'Men Tapered Fit Flat-Front Trousers', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 150
    WHERE id = prod_ids[17];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img17.png'
    WHERE product_id = prod_ids[17];
    
    UPDATE products 
    SET title = 'Boy Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 180
    WHERE id = prod_ids[18];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img18.png'
    WHERE product_id = prod_ids[18];
    
    UPDATE products 
    SET title = 'Boy Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 160
    WHERE id = prod_ids[19];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img19.png'
    WHERE product_id = prod_ids[19];
    
    UPDATE products 
    SET title = 'Women Palazzo Pants with Waist Belt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 190
    WHERE id = prod_ids[20];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img20.png'
    WHERE product_id = prod_ids[20];
    
    UPDATE products 
    SET title = 'Women Zip-Front Relaxed Fit Jacket', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 170
    WHERE id = prod_ids[21];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img21.png'
    WHERE product_id = prod_ids[21];
    
    UPDATE products 
    SET title = 'Women Palazzo Pants with Waist Belt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 200
    WHERE id = prod_ids[22];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img22.png'
    WHERE product_id = prod_ids[22];
    
    UPDATE products 
    SET title = 'Boy Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 180
    WHERE id = prod_ids[23];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img23.png'
    WHERE product_id = prod_ids[23];
    
    UPDATE products 
    SET title = 'Boy Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 210
    WHERE id = prod_ids[24];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img24.png'
    WHERE product_id = prod_ids[24];
    
    UPDATE products 
    SET title = 'Girls Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 190
    WHERE id = prod_ids[25];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img25.png'
    WHERE product_id = prod_ids[25];
    
    UPDATE products 
    SET title = 'Women Zip-Front Relaxed Fit Jacket', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 220
    WHERE id = prod_ids[26];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img26.png'
    WHERE product_id = prod_ids[26];
    
    UPDATE products 
    SET title = 'Girls Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 200
    WHERE id = prod_ids[27];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img27.png'
    WHERE product_id = prod_ids[27];
    
    UPDATE products 
    SET title = 'Men Slim Fit Relaxed Denim Jacket', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 230
    WHERE id = prod_ids[28];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img28.png'
    WHERE product_id = prod_ids[28];
    
    UPDATE products 
    SET title = 'Women Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 210
    WHERE id = prod_ids[29];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img29.png'
    WHERE product_id = prod_ids[29];
    
    UPDATE products 
    SET title = 'Girls Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 240
    WHERE id = prod_ids[30];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img30.png'
    WHERE product_id = prod_ids[30];
    
    UPDATE products 
    SET title = 'Men Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 220
    WHERE id = prod_ids[31];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img31.png'
    WHERE product_id = prod_ids[31];
    
    UPDATE products 
    SET title = 'Men Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 250
    WHERE id = prod_ids[32];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img32.png'
    WHERE product_id = prod_ids[32];
    
    UPDATE products 
    SET title = 'Girls Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 230
    WHERE id = prod_ids[33];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img33.png'
    WHERE product_id = prod_ids[33];
    
    UPDATE products 
    SET title = 'Women Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 260
    WHERE id = prod_ids[34];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img34.png'
    WHERE product_id = prod_ids[34];
    
    UPDATE products 
    SET title = 'Women Zip-Front Relaxed Fit Jacket', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 240
    WHERE id = prod_ids[35];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img35.png'
    WHERE product_id = prod_ids[35];
    
    UPDATE products 
    SET title = 'Women Zip-Front Relaxed Fit Jacket', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 270
    WHERE id = prod_ids[36];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img36.png'
    WHERE product_id = prod_ids[36];
    
    UPDATE products 
    SET title = 'Women Round Neck Cotton Top', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 250
    WHERE id = prod_ids[37];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img37.png'
    WHERE product_id = prod_ids[37];
    
    UPDATE products 
    SET title = 'Men Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 280
    WHERE id = prod_ids[38];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img38.png'
    WHERE product_id = prod_ids[38];
    
    UPDATE products 
    SET title = 'Men Printed Plain Cotton Shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 260
    WHERE id = prod_ids[39];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img39.png'
    WHERE product_id = prod_ids[39];
    
    UPDATE products 
    SET title = 'Men Slim Fit Relaxed Denim Jacket', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 290
    WHERE id = prod_ids[40];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img40.png'
    WHERE product_id = prod_ids[40];
    
    UPDATE products 
    SET title = 'Men Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 270
    WHERE id = prod_ids[41];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img41.png'
    WHERE product_id = prod_ids[41];
    
    UPDATE products 
    SET title = 'Boy Round Neck Pure Cotton T-shirt', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 300
    WHERE id = prod_ids[42];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img42.png'
    WHERE product_id = prod_ids[42];
    
    UPDATE products 
    SET title = 'Kid Tapered Slim Fit Trouser', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 280
    WHERE id = prod_ids[43];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img43.png'
    WHERE product_id = prod_ids[43];
    
    UPDATE products 
    SET title = 'Women Zip-Front Relaxed Fit Jacket', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 310
    WHERE id = prod_ids[44];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img44.png'
    WHERE product_id = prod_ids[44];
    
    UPDATE products 
    SET title = 'Men Slim Fit Relaxed Denim Jacket', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 290
    WHERE id = prod_ids[45];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img45.png'
    WHERE product_id = prod_ids[45];
    
    UPDATE products 
    SET title = 'Men Slim Fit Relaxed Denim Jacket', description = 'A lightweight, usually knitted, pullover shirt, close-fitting and with a round neckline and short sleeves, worn as an undershirt or outer garment.', price = 320
    WHERE id = prod_ids[46];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/p_img46.png'
    WHERE product_id = prod_ids[46];
    
END $$;
