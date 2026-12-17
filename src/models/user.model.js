import pool from "../config/db.js";

import { hashPassword } from "../utils/password.js";

// Các trường thông tin công khai của người dùng
const PUBLIC_FIELDS = `
  id,
  full_name AS fullName,
  email,
  role,
  created_at AS createdAt
`;

const SELECT_USER = `
  SELECT ${PUBLIC_FIELDS}
  FROM users
`;

// 1. Tìm người dùng theo email
// Chỉ dùng cho quá trình xác thực
export async function findByEmail(email) {
  const [rows] = await pool.execute(
    `SELECT
       ${PUBLIC_FIELDS},
       password_hash AS passwordHash
     FROM users
     WHERE email = ?`,
    [email.trim().toLowerCase()],
  );

  return rows[0];
}

// 2. Tìm người dùng theo ID
// Hỗ trợ cả Customer và Admin
export async function findById(id) {
  const [rows] = await pool.execute(
    `${SELECT_USER}
     WHERE id = ?`,
    [id],
  );

  return rows[0];
}

// 3. Lấy danh sách khách hàng
export async function findAll() {
  const [rows] = await pool.execute(`
    ${SELECT_USER}
    WHERE role = 'customer'
    ORDER BY id DESC
  `);

  return rows;
}

// 4. Lấy chi tiết khách hàng
// Giữ phạm vi CRUD từ Lab 7
export async function findCustomerById(id) {
  const [rows] = await pool.execute(
    `${SELECT_USER}
     WHERE id = ?
       AND role = 'customer'`,
    [id],
  );

  return rows[0];
}

// 5. Tạo người dùng
export async function create({
  fullName,
  email,
  password,
  passwordHash,
  role = "customer",
}) {
  // Tương thích CRUD cũ và Auth Controller mới
  const hashedPassword = passwordHash ?? (await hashPassword(password));

  const [result] = await pool.execute(
    `INSERT INTO users (
      full_name,
      email,
      password_hash,
      role
    )
    VALUES (?, ?, ?, ?)`,
    [fullName.trim(), email.trim().toLowerCase(), hashedPassword, role],
  );

  return findById(result.insertId);
}

// 6. Cập nhật khách hàng
export async function update(id, data) {
  const assignments = [];
  const params = [];

  if (data.fullName !== undefined) {
    assignments.push("full_name = ?");
    params.push(data.fullName.trim());
  }

  if (data.email !== undefined) {
    assignments.push("email = ?");
    params.push(data.email.trim().toLowerCase());
  }

  if (data.password !== undefined) {
    const passwordHash = await hashPassword(data.password);

    assignments.push("password_hash = ?");
    params.push(passwordHash);
  }

  if (assignments.length === 0) {
    return findCustomerById(id);
  }

  await pool.execute(
    `UPDATE users
     SET ${assignments.join(", ")}
     WHERE id = ?
       AND role = 'customer'`,
    [...params, id],
  );

  return findCustomerById(id);
}

// 7. Xóa khách hàng
export async function remove(id) {
  const [result] = await pool.execute(
    `DELETE FROM users
     WHERE id = ?
       AND role = 'customer'`,
    [id],
  );

  return result.affectedRows > 0;
}

// 8. Nâng cấp mật khẩu scrypt sang bcrypt
export async function upgradePasswordHash(id, oldHash, newHash) {
  const [result] = await pool.execute(
    `UPDATE users
     SET password_hash = ?
     WHERE id = ?
       AND BINARY password_hash = ?`,
    [newHash, id, oldHash],
  );

  return result.affectedRows > 0;
}

// 9. Lấy mật khẩu đã băm theo ID
// Chỉ sử dụng nội bộ trong quá trình xác thực
export async function findByIdWithPassword(id) {
  const [rows] = await pool.execute(
    `SELECT
       id,
       password_hash AS passwordHash
     FROM users
     WHERE id = ?`,
    [id],
  );

  return rows[0];
}
