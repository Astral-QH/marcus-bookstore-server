
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";

import app from "../src/app.js";
import pool from "../src/config/db.js";

import * as User
  from "../src/models/user.model.js";

import { signToken }
  from "../src/utils/token.js";

import { hashPassword }
  from "../src/utils/password.js";

const runId = randomUUID();
const marker = `LAB8-TEST-${runId}`;

const emailA = `a-${runId}@example.com`;
const emailB = `b-${runId}@example.com`;
const adminEmail = `admin-${runId}@example.com`;

const password = `TestA1-${randomUUID()}`;

let server;
let base;
let passed = 0;

function pass(name) {
  passed++;
  console.log(`[PASS] ${name}`);
}

// Gửi HTTP Request
async function request(
  method,
  path,
  token,
  body,
) {
  const headers = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${base}${path}`, {
    method,
    headers,

    body: body === undefined
      ? undefined
      : JSON.stringify(body),

    signal: AbortSignal.timeout(10000),
  });

  const raw = await response.text();

  return {
    status: response.status,

    body: raw ? JSON.parse(raw) : null,
  };
}

async function expect(
  method,
  path,
  status,
  token,
  body,
) {
  const result = await request(
    method,
    path,
    token,
    body,
  );

  assert.equal(
    result.status,
    status,
    `${method} ${path}: expected ${status}, got ${result.status}`,
  );

  return result.body;
}

try {
  // Khởi động Express trên cổng tạm thời
  server = app.listen(0, "127.0.0.1");

  await once(server, "listening");

  base =
    `http://127.0.0.1:${server.address().port}/api`;

  // 01. API công khai
  await expect("GET", "/health", 200);
  await expect("GET", "/products", 200);
  await expect("GET", "/categories", 200);

  pass("01 - Public APIs accessible");

  // 02. Đăng ký hai khách hàng
  const accountA = await expect(
    "POST",
    "/auth/register",
    201,
    undefined,
    {
      fullName: "Lab 8 Customer A",
      email: emailA,
      password,
    },
  );

  const accountB = await expect(
    "POST",
    "/auth/register",
    201,
    undefined,
    {
      fullName: "Lab 8 Customer B",
      email: emailB,
      password,
    },
  );

  assert.equal(accountA.user.role, "customer");
  assert.equal(accountB.user.role, "customer");

  const tokenA = accountA.token;
  const tokenB = accountB.token;

  pass("02 - Customer registration succeeds");

  // Tạo Admin dành riêng cho kiểm thử
  const admin = await User.create({
    fullName: "Lab 8 Test Admin",
    email: adminEmail,
    passwordHash: await hashPassword(password),
    role: "admin",
  });

  const adminToken = signToken(admin);

  // 03. Đăng ký trùng email
  await expect(
    "POST",
    "/auth/register",
    409,
    undefined,
    {
      fullName: "Duplicate Account",
      email: emailA,
      password,
    },
  );

  pass("03 - Duplicate email rejected");

  // 04. Validation đăng ký
  const registration = {
    fullName: "Invalid Account",
    email: `invalid-${runId}@example.com`,
    password,
  };

  await expect(
    "POST",
    "/auth/register",
    400,
    undefined,
    {
      ...registration,
      password: "12345678",
    },
  );

  await expect(
    "POST",
    "/auth/register",
    400,
    undefined,
    {
      ...registration,
      role: "admin",
    },
  );

  pass("04 - Weak password and role injection rejected");

  // 05. Đăng nhập
  const login = await expect(
    "POST",
    "/auth/login",
    200,
    undefined,
    {
      email: emailA,
      password,
    },
  );

  assert.equal(login.user.id, accountA.user.id);

  await expect(
    "POST",
    "/auth/login",
    401,
    undefined,
    {
      email: emailA,
      password: "WrongPassword123",
    },
  );

  pass("05 - Login success and failure");

  // 06. API /auth/me
  await expect("GET", "/auth/me", 401);

  await expect(
    "GET",
    "/auth/me",
    401,
    "invalid-token",
  );

  const me = await expect(
    "GET",
    "/auth/me",
    200,
    tokenA,
  );

  assert.equal(me.id, accountA.user.id);
  assert.equal("passwordHash" in me, false);
  assert.equal("password_hash" in me, false);

  pass("06 - Auth me protected");

  // Các API chỉ dành cho Admin
  // Dùng ID hoặc body không hợp lệ
  // để tránh thay đổi dữ liệu nếu phân quyền lỗi
  const adminRoutes = [
    ["POST", "/products"],
    ["PUT", "/products/invalid"],
    ["PATCH", "/products/invalid/stock"],
    ["DELETE", "/products/invalid"],

    ["POST", "/categories"],
    ["PUT", "/categories/invalid"],
    ["DELETE", "/categories/invalid"],

    ["GET", "/users"],
    ["GET", "/users/invalid"],
    ["POST", "/users"],
    ["PUT", "/users/invalid"],
    ["DELETE", "/users/invalid"],

    ["GET", "/orders"],
    ["PATCH", "/orders/invalid/status"],
    ["DELETE", "/orders/invalid"],
  ];

  // 07. Guest bị chặn
  for (const [method, path] of adminRoutes) {
    await expect(
      method,
      path,
      401,
      undefined,
      ["POST", "PUT", "PATCH"].includes(method)
        ? {}
        : undefined,
    );
  }

  pass("07 - All admin routes deny guests");

  // 08. Customer bị chặn
  for (const [method, path] of adminRoutes) {
    await expect(
      method,
      path,
      403,
      tokenA,
      ["POST", "PUT", "PATCH"].includes(method)
        ? {}
        : undefined,
    );
  }

  pass("08 - All admin routes deny customers");

  // 09. Admin tạo danh mục và sách
  const category = await expect(
    "POST",
    "/categories",
    201,
    adminToken,
    { name: marker },
  );

  const product = await expect(
    "POST",
    "/products",
    201,
    adminToken,
    {
      name: marker,
      price: 10000,
      stock: 5,
      categoryId: category.id,
      image: "",
      description: "Temporary Lab 8 fixture",
    },
  );

  const productPath = `/products/${product.id}`;

  const edited = await expect(
    "PUT",
    productPath,
    200,
    adminToken,
    { price: 12000 },
  );

  assert.equal(edited.price, 12000);

  const restocked = await expect(
    "PATCH",
    `${productPath}/stock`,
    200,
    adminToken,
    { stock: 5 },
  );

  assert.equal(restocked.stock, 5);

  await expect(
    "GET",
    "/users",
    200,
    adminToken,
  );

  pass("09 - Admin product CRUD access");

  // 10. Guest không được đặt hàng
  const orderInput = {
    customerName: marker,
    phone: "0900000000",
    address: "Lab 8 Test Address",

    items: [
      {
        productId: product.id,
        quantity: 2,
      },
    ],
  };

  await expect(
    "POST",
    "/orders",
    401,
    undefined,
    orderInput,
  );

  await expect(
    "GET",
    "/orders/my",
    401,
  );

  pass("10 - Orders require authentication");

  // 11. Không được giả mạo userId
  await expect(
    "POST",
    "/orders",
    400,
    tokenA,
    {
      ...orderInput,
      userId: accountB.user.id,
    },
  );

  pass("11 - Order userId injection rejected");

  // 12. Đặt hàng thành công
  const order = await expect(
    "POST",
    "/orders",
    201,
    tokenA,
    orderInput,
  );

  assert.equal(order.userId, accountA.user.id);
  assert.equal(order.total, 24000);
  assert.equal(order.status, "pending");

  const afterOrder = await expect(
    "GET",
    productPath,
    200,
  );

  assert.equal(afterOrder.stock, 3);

  pass("12 - Order ownership and stock transaction");

  // 13. Danh sách đơn của tôi
  const ordersA = await expect(
    "GET",
    "/orders/my",
    200,
    tokenA,
  );

  const ordersB = await expect(
    "GET",
    "/orders/my",
    200,
    tokenB,
  );

  assert.ok(
    ordersA.some((o) => o.id === order.id),
  );

  assert.ok(
    !ordersB.some((o) => o.id === order.id),
  );

  pass("13 - My orders isolated by account");

  // 14. Kiểm tra quyền sở hữu đơn hàng
  const orderPath = `/orders/${order.id}`;

  await expect(
    "GET",
    orderPath,
    200,
    tokenA,
  );

  await expect(
    "GET",
    orderPath,
    404,
    tokenB,
  );

  await expect(
    "GET",
    orderPath,
    401,
  );

  await expect(
    "GET",
    orderPath,
    200,
    adminToken,
  );

  const allOrders = await expect(
    "GET",
    "/orders",
    200,
    adminToken,
  );

  assert.ok(
    allOrders.some((o) => o.id === order.id),
  );

  pass("14 - Order ownership and admin access");

  // 15. Bảo toàn nghiệp vụ Lab 6
  // Sản phẩm đã nằm trong đơn không được xóa
  await expect(
    "DELETE",
    productPath,
    409,
    adminToken,
  );

  // Customer không được tự cập nhật trạng thái
  await expect(
    "PATCH",
    `${orderPath}/status`,
    403,
    tokenA,
    { status: "cancelled" },
  );

  // Admin hủy đơn
  const cancelled = await expect(
    "PATCH",
    `${orderPath}/status`,
    200,
    adminToken,
    { status: "cancelled" },
  );

  assert.equal(cancelled.status, "cancelled");

  // Tồn kho được hoàn lại
  const restored = await expect(
    "GET",
    productPath,
    200,
  );

  assert.equal(restored.stock, 5);

  // Xóa dữ liệu kiểm thử qua API
  await expect(
    "DELETE",
    orderPath,
    204,
    adminToken,
  );

  await expect(
    "DELETE",
    productPath,
    204,
    adminToken,
  );

  await expect(
    "DELETE",
    `/categories/${category.id}`,
    204,
    adminToken,
  );

  pass("15 - Cancellation and stock restoration preserved");

} catch (err) {
  console.error("[FAIL]", err.message);
  process.exitCode = 1;

} finally {
  try {
    // Dọn dẹp dự phòng khi kiểm thử thất bại.
    // Chỉ tác động dữ liệu có mã UUID của lần chạy.
    await pool.execute(
      "DELETE FROM orders WHERE customer_name = ?",
      [marker],
    );

    await pool.execute(
      "DELETE FROM products WHERE name = ?",
      [marker],
    );

    await pool.execute(
      "DELETE FROM categories WHERE name = ?",
      [marker],
    );

    await pool.execute(
      "DELETE FROM users WHERE email IN (?, ?, ?)",
      [emailA, emailB, adminEmail],
    );

    const [[remaining]] = await pool.execute(
      `SELECT
        (SELECT COUNT(*) FROM users
          WHERE email IN (?, ?, ?))
        +
        (SELECT COUNT(*) FROM products
          WHERE name = ?)
        +
        (SELECT COUNT(*) FROM categories
          WHERE name = ?)
        +
        (SELECT COUNT(*) FROM orders
          WHERE customer_name = ?)
        AS total`,
      [
        emailA,
        emailB,
        adminEmail,
        marker,
        marker,
        marker,
      ],
    );

    assert.equal(Number(remaining.total), 0);

    pass("16 - Test fixtures cleaned up");

  } catch (err) {
    console.error("[FAIL] Cleanup:", err.message);
    process.exitCode = 1;

  } finally {
    if (server?.listening) {
      await new Promise((resolve) => {
        server.close(resolve);
      });
    }

    await pool.end();
  }

  console.log(`\nRESULT: ${passed}/16 PASS`);

  if (passed !== 16) {
    process.exitCode = 1;
  }
}
