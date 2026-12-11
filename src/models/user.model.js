import pool from "../config/db.js";

import { randomBytes, scrypt } from "node:crypto";

import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

// Cấu hình băm mật khẩu
const SCRYPT_OPTIONS = {
  N: 32768,
  r: 8,
  p: 3,
  maxmem: 64 * 1024 * 1024,
};

// Chỉ lấy các trường được phép trả về
const SELECT_USER = `
  SELECT
    id,
    full_name AS fullName,
    email,
    role,
    created_at AS createdAt
  FROM users
`;

// Băm mật khẩu trước khi lưu
async function hashPassword(password) {
  const salt = randomBytes(16);

  const key = await scryptAsync(password, salt, 64, SCRYPT_OPTIONS);

  return [
    "scrypt",
    SCRYPT_OPTIONS.N,
    SCRYPT_OPTIONS.r,
    SCRYPT_OPTIONS.p,
    salt.toString("hex"),
    key.toString("hex"),
  ].join("$");
}

// 1. Lấy danh sách khách hàng
export async function findAll() {
  const [rows] = await pool.execute(`
    ${SELECT_USER}
    WHERE role = 'customer'
    ORDER BY id DESC
  `);

  return rows;
}

// 2. Lấy chi tiết khách hàng
export async function findById(id) {
  const [rows] = await pool.execute(
    `${SELECT_USER}
     WHERE id = ?
       AND role = 'customer'`,
    [id],
  );

  return rows[0];
}

// 3. Thêm người dùng
export async function create({ fullName, email, password }) {
  const passwordHash = await hashPassword(password);

  const [result] = await pool.execute(
    `INSERT INTO users (
      full_name,
      email,
      password_hash,
      role
    )
    VALUES (?, ?, ?, 'customer')`,
    [fullName, email, passwordHash],
  );

  return findById(result.insertId);
}

// 4. Cập nhật người dùng
export async function update(id, data) {
  const assignments = [];
  const params = [];

  if (data.fullName !== undefined) {
    assignments.push("full_name = ?");
    params.push(data.fullName);
  }

  if (data.email !== undefined) {
    assignments.push("email = ?");
    params.push(data.email);
  }

  if (data.password !== undefined) {
    const passwordHash = await hashPassword(data.password);

    assignments.push("password_hash = ?");
    params.push(passwordHash);
  }

  if (assignments.length === 0) {
    return findById(id);
  }

  await pool.execute(
    `UPDATE users
     SET ${assignments.join(", ")}
     WHERE id = ?
       AND role = 'customer'`,
    [...params, id],
  );

  return findById(id);
}

// 5. Xóa người dùng
export async function remove(id) {
  const [result] = await pool.execute(
    `DELETE FROM users
     WHERE id = ?
       AND role = 'customer'`,
    [id],
  );

  return result.affectedRows > 0;
}
