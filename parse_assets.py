import re

with open('/home/blank/WEB/marketplace/assets/frontend_assets/assets.js', 'r') as f:
    content = f.read()

pattern = re.compile(
    r'name:\s*"(.*?)",\s*description:\s*"(.*?)",\s*price:\s*(\d+),\s*image:\s*\[(.*?)\].*?category:\s*"(.*?)"', 
    re.DOTALL
)

matches = pattern.findall(content)

sql = """
DO $$
DECLARE
    prod_ids UUID[];
BEGIN
    SELECT array_agg(id) INTO prod_ids FROM products;
"""

for i in range(min(46, len(matches))):
    name, description, price, images_str, category = matches[i]
    first_img = images_str.split(',')[0].strip()
    img_filename = first_img + ".png"
    
    escaped_title = name.replace("'", "''")
    escaped_desc = description.replace("'", "''")
    
    sql += f"""
    UPDATE products 
    SET title = '{escaped_title}', description = '{escaped_desc}', price = {price}
    WHERE id = prod_ids[{i+1}];
    
    UPDATE product_images 
    SET url = '/assets/frontend_assets/{img_filename}'
    WHERE product_id = prod_ids[{i+1}];
    """

sql += """
END $$;
"""

with open("correct_updates.sql", "w") as f:
    f.write(sql)
