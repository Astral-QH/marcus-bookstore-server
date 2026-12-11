import pool from "../config/db.js";

// 1. Lấy danh sách danh mục
export async function findAll() {
  const [rows] = await pool.execute(`
    SELECT id, name
    FROM categories
    ORDER BY name
  `);

  return rows;
}

// 2. Lấy chi tiết danh mục
export async function findById(id) {
  const [rows] = await pool.execute(
    `SELECT id, name
     FROM categories
     WHERE id = ?`,
    [id],
  );

  return rows[0];
}

// 3. Thêm danh mục
export async function create({ name }) {
  const [result] = await pool.execute(
    `INSERT INTO categories (name)
     VALUES (?)`,
    [name],
  );

  return findById(result.insertId);
}

// 4. Cập nhật danh mục
export async function update(id, { name }) {
  await pool.execute(
    `UPDATE categories
     SET name = ?
     WHERE id = ?`,
    [name, id],
  );

  return findById(id);
}

// 5. Xóa danh mục
export async function remove(id) {
  const [result] = await pool.execute(
    `DELETE FROM categories
     WHERE id = ?`,
    [id],
  );

  return result.affectedRows > 0;
}
