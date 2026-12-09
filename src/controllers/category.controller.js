import { products } from "../data/products.js";

// GET /api/categories
// Lấy danh sách danh mục không trùng lặp
export function getAllCategories(req, res) {
  const categories = [...new Set(products.map((product) => product.category))];

  res.json(categories);
}
