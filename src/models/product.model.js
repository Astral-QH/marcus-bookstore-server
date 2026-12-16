import pool from "../config/db.js";
import { HttpError } from "../utils/HttpError.js";

// Câu truy vấn sản phẩm dùng chung
const SELECT_PRODUCT = `
  SELECT
    p.id,
    p.name,
    p.price,
    COALESCE(p.image_url, '') AS image,
    COALESCE(p.description, '') AS description,
    p.stock,
    p.category_id AS categoryId,
    c.name AS category
  FROM products p
  JOIN categories c ON c.id = p.category_id
`;

// Các phương thức sắp xếp được phép
const ORDER_BY = {
  newest: "p.id DESC",
  id_asc: "p.id ASC",
  price_asc: "p.price ASC, p.id ASC",
  price_desc: "p.price DESC, p.id ASC",
  stock_asc: "p.stock ASC, p.id ASC",
};

// Ánh xạ thuộc tính JSON sang cột SQL
const UPDATE_FIELDS = {
  name: "name",
  price: "price",
  image: "image_url",
  description: "description",
  stock: "stock",
  categoryId: "category_id",
};

// 1. Lấy danh sách sản phẩm

export async function findAll({
  keyword,
  categoryId,
  sort = "newest",
  page = 1,
  limit = 12,
  maxPrice,
  minStock,
  maxStock,
} = {}) {
  const where = [];
  const params = [];

  // Tìm kiếm theo tên sách
  if (keyword?.trim()) {
    where.push("p.name LIKE ?");
    params.push(`%${keyword.trim()}%`);
  }

  // Lọc theo danh mục
  if (categoryId !== undefined) {
    where.push("p.category_id = ?");
    params.push(categoryId);
  }

  // Lọc theo giá tối đa
  if (maxPrice !== undefined) {
    where.push("p.price <= ?");
    params.push(maxPrice);
  }

  // Lọc theo tồn kho tối thiểu
  if (minStock !== undefined) {
    where.push("p.stock >= ?");
    params.push(minStock);
  }

  // Lọc theo tồn kho tối đa
  if (maxStock !== undefined) {
    where.push("p.stock <= ?");
    params.push(maxStock);
  }

  const whereSql = where.length
    ? `WHERE ${where.join(" AND ")}`
    : "";

  // Sắp xếp và phân trang
  const orderBy = Object.hasOwn(ORDER_BY, sort)
    ? ORDER_BY[sort]
    : ORDER_BY.newest;

  const offset = (page - 1) * limit;

  // Lấy danh sách sản phẩm
  const [items] = await pool.execute(
    `${SELECT_PRODUCT}
     ${whereSql}
     ORDER BY ${orderBy}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  // Đếm tổng sản phẩm thỏa mãn bộ lọc
  const [[{ total }]] = await pool.execute(
    `SELECT COUNT(*) AS total
     FROM products p
     ${whereSql}`,
    params,
  );

  return {
    items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

// 2. Lấy chi tiết sản phẩm theo ID
export async function findById(id) {
  const [rows] = await pool.execute(`${SELECT_PRODUCT} WHERE p.id = ?`, [id]);

  return rows[0];
}

// 3. Thêm sản phẩm
export async function create(data) {
  const {
    name,
    price,
    image = "",
    description = "",
    stock = 0,
    categoryId,
  } = data;

  const [result] = await pool.execute(
    `INSERT INTO products (
      name,
      price,
      image_url,
      description,
      stock,
      category_id
    )
    VALUES (?, ?, ?, ?, ?, ?)`,
    [name, price, image, description, stock, categoryId],
  );

  return findById(result.insertId);
}

// 4. Cập nhật sản phẩm
export async function update(id, data) {
  const fields = Object.keys(data);

  if (fields.length === 0) {
    throw new HttpError(400, "Không có dữ liệu cập nhật");
  }

  const assignments = [];
  const params = [];

  for (const field of fields) {
    if (!Object.hasOwn(UPDATE_FIELDS, field)) {
      throw new HttpError(400, "Có thuộc tính không được phép cập nhật");
    }

    assignments.push(`${UPDATE_FIELDS[field]} = ?`);
    params.push(data[field]);
  }

  await pool.execute(
    `UPDATE products
     SET ${assignments.join(", ")}
     WHERE id = ?`,
    [...params, id],
  );

  return findById(id);
}

// 5. Cập nhật riêng số lượng tồn kho
export async function updateStock(id, stock) {
  return update(id, { stock });
}

// 6. Xóa sản phẩm
export async function remove(id) {
  const [result] = await pool.execute("DELETE FROM products WHERE id = ?", [
    id,
  ]);

  return result.affectedRows > 0;
}
