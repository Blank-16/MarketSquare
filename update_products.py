import re

products = [
    ("Floral Off-Shoulder Top", "A beautiful floral off-shoulder top for women, perfect for summer.", 35.00),
    ("Men's Pink Polo Shirt", "Comfortable cotton pink polo shirt for men.", 40.00),
    ("Kids Graphic T-Shirt", "Cute and comfortable graphic tee for kids.", 20.00),
    ("Women's Denim Jacket", "Classic blue denim jacket, a wardrobe staple.", 60.00),
    ("Men's Chino Pants", "Slim fit chino pants for a smart casual look.", 45.00),
    ("Summer Maxi Dress", "Light and breezy maxi dress with floral patterns.", 55.00),
    ("Men's Athletic Shorts", "Breathable running shorts with moisture-wicking technology.", 25.00),
    ("Women's Activewear Leggings", "High-waisted leggings for yoga and workouts.", 30.00),
    ("Unisex Classic Hoodie", "Warm and cozy fleece pullover hoodie.", 50.00),
    ("Men's Oxford Button-Down", "Crisp white Oxford shirt for business or casual wear.", 45.00),
    ("Women's V-Neck Sweater", "Soft knit v-neck sweater, perfect for layering.", 40.00),
    ("Kids Denim Overalls", "Durable and stylish denim overalls for children.", 35.00),
    ("Men's Crewneck T-Shirt", "Premium cotton crewneck t-shirt in solid colors.", 15.00),
    ("Women's Leather Jacket", "Faux leather moto jacket with zipper details.", 75.00),
    ("Men's Puffer Vest", "Lightweight insulated puffer vest for chilly days.", 55.00),
    ("Women's High-Rise Jeans", "Classic straight-leg high-rise denim jeans.", 65.00),
    ("Kids Puffer Jacket", "Warm winter puffer jacket with hood for kids.", 45.00),
    ("Men's Slim Fit Jeans", "Everyday slim fit denim jeans in dark wash.", 50.00),
    ("Women's Pleated Skirt", "Elegant midi-length pleated skirt.", 40.00),
    ("Unisex Striped Sweater", "Cozy knit sweater with classic stripes.", 45.00),
    ("Women's Wrap Dress", "Flattering wrap dress suitable for any occasion.", 55.00),
    ("Men's Casual Blazer", "Unstructured blazer for a relaxed professional look.", 85.00),
    ("Kids Cotton Pajamas", "Soft and breathable 2-piece pajama set.", 25.00),
    ("Women's Trench Coat", "Classic double-breasted trench coat.", 90.00),
    ("Men's Swim Trunks", "Quick-dry swim trunks with mesh lining.", 30.00),
    ("Women's Cardigan", "Button-up knit cardigan sweater.", 35.00),
    ("Men's Cargo Pants", "Durable cargo pants with multiple pockets.", 45.00),
    ("Kids Raincoat", "Waterproof raincoat with playful patterns.", 30.00),
    ("Women's Silk Blouse", "Elegant silk button-up blouse.", 60.00),
    ("Men's V-Neck T-Shirt", "Comfortable everyday v-neck tee.", 15.00),
    ("Women's Denim Shorts", "Classic cut-off denim shorts.", 35.00),
    ("Unisex Windbreaker", "Lightweight zip-up windbreaker jacket.", 45.00),
    ("Women's Cashmere Sweater", "Luxuriously soft cashmere crewneck.", 120.00),
    ("Men's Flannel Shirt", "Plaid flannel shirt, perfect for fall.", 40.00),
    ("Kids Winter Beanie", "Warm knit beanie with pom-pom.", 15.00),
    ("Women's Wide-Leg Pants", "Comfortable and flowy wide-leg trousers.", 50.00),
    ("Men's Linen Shirt", "Breathable linen shirt for warm weather.", 45.00),
    ("Women's Puffer Coat", "Long insulated puffer coat for severe cold.", 110.00),
    ("Kids Graphic Sweatshirt", "Cozy sweatshirt with fun graphics.", 25.00),
    ("Men's Jogger Pants", "Comfortable fleece jogger pants.", 35.00),
    ("Women's Maxi Skirt", "Boho-style tiered maxi skirt.", 40.00),
    ("Unisex Beanie", "Classic knit beanie in neutral colors.", 15.00),
    ("Women's Tunic Top", "Flowy tunic top, great with leggings.", 30.00),
    ("Men's Board Shorts", "Performance board shorts for surfing.", 35.00),
    ("Kids Party Dress", "Sparkly dress for special occasions.", 40.00),
    ("Women's Satin Cami", "Elegant satin camisole top.", 25.00)
]

sql = ""
for i, item in enumerate(products):
    title, desc, price = item
    img_num = i + 1
    escaped_title = title.replace("'", "''")
    escaped_desc = desc.replace("'", "''")
    
    sql += f"""
    UPDATE products 
    SET title = '{escaped_title}', description = '{escaped_desc}', price = {price}
    WHERE id = (
        SELECT product_id FROM product_images WHERE url = '/assets/frontend_assets/p_img{img_num}.png' LIMIT 1
    );
    """

with open("update.sql", "w") as f:
    f.write(sql)
