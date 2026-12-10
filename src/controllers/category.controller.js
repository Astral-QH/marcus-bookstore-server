import * as Category from "../models/category.model.js";

// GET /api/categories
// Lấy danh sách danh mục từ MariaDB
export async function getAll(req, res) {
  const categories = await Category.findAll();

  res.json(categories);
}
