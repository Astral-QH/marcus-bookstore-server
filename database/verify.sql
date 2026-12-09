-- Kiem tra sau khi import schema.sql va seed.sql.
USE marcus_bookstore;
SHOW TABLES;

SELECT 'categories' AS table_name, COUNT(*) AS row_count FROM categories
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'order_items', COUNT(*) FROM order_items;

SELECT c.id, c.name AS category,
       COUNT(p.id) AS total_books,
       SUM(CASE WHEN p.stock > 0 THEN 1 ELSE 0 END) AS in_stock,
       SUM(CASE WHEN p.stock = 0 THEN 1 ELSE 0 END) AS out_of_stock
FROM categories c
LEFT JOIN products p ON p.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

SELECT COUNT(*) AS total_books,
       SUM(CASE WHEN stock > 0 THEN 1 ELSE 0 END) AS in_stock,
       SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END) AS out_of_stock,
       SUM(CASE WHEN price < 100000 THEN 1 ELSE 0 END) AS under_100k,
       SUM(CASE WHEN stock BETWEEN 1 AND 5 THEN 1 ELSE 0 END) AS low_stock
FROM products;

SELECT p.id, p.name, p.price, p.image_url, c.name AS category, p.stock
FROM products p JOIN categories c ON p.category_id = c.id
ORDER BY p.id LIMIT 10;
