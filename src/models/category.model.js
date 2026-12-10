import pool from "../config/db.js";

// Lấy danh sách danh mục
export async function findAll() {
  const [rows] = await pool.execute(`
    SELECT id, name
    FROM categories
    ORDER BY name
  `);

  return rows;
}
