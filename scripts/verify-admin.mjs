import assert from "node:assert/strict";
import { once } from "node:events";

import app from "../src/app.js";
import pool from "../src/config/db.js";

import * as User from "../src/models/user.model.js";

import { verifyToken } from "../src/utils/token.js";

import { verifyPassword } from "../src/utils/password.js";

const email = (process.argv[2] || "admin@marcusbookstore.vn")
  .trim()
  .toLowerCase();

const password = process.env.MARCUS_ADMIN_PASSWORD;

delete process.env.MARCUS_ADMIN_PASSWORD;

let server;
let base;
let passed = 0;

function pass(name) {
  passed++;

  console.log(`[PASS] ${name}`);
}

// Gửi HTTP Request
async function request(method, path, token, body) {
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

    body: body === undefined ? undefined : JSON.stringify(body),

    signal: AbortSignal.timeout(10000),
  });

  const raw = await response.text();

  return {
    status: response.status,
    body: raw ? JSON.parse(raw) : null,
  };
}

try {
  if (!password) {
    throw new Error("Thiếu mật khẩu Admin để kiểm thử");
  }

  // 01. Tài khoản tồn tại trong MySQL
  const account = await User.findByEmail(email);

  assert.ok(account);

  pass("01 - Admin account exists");

  // 02. Tài khoản có quyền Admin
  assert.equal(account.role, "admin");

  pass("02 - Admin role is correct");

  // 03. Mật khẩu được băm bằng bcrypt
  assert.match(account.passwordHash, /^\$2[aby]\$10\$/);

  pass("03 - Password stored as bcrypt");

  // 04. Mật khẩu được xác thực đúng
  assert.equal(await verifyPassword(password, account.passwordHash), true);

  pass("04 - Admin password verified");

  // Khởi động Express trên cổng tạm thời
  server = app.listen(0, "127.0.0.1");

  await once(server, "listening");

  base = `http://127.0.0.1:${server.address().port}/api`;

  // 05. Đăng nhập Admin qua HTTP
  const login = await request("POST", "/auth/login", undefined, {
    email,
    password,
  });

  assert.equal(login.status, 200);
  assert.equal(login.body.user.id, account.id);
  assert.equal(login.body.user.role, "admin");

  pass("05 - Admin login succeeds");

  const token = login.body.token;

  // 06. JWT hợp lệ và có quyền Admin
  const payload = verifyToken(token);

  assert.equal(payload.sub, account.id);
  assert.equal(payload.role, "admin");

  pass("06 - Admin JWT is valid");

  // 07. Không rò rỉ mật khẩu
  for (const field of ["password", "passwordHash", "password_hash"]) {
    assert.equal(field in login.body.user, false);
  }

  pass("07 - No password leak");

  // 08. API /auth/me hoạt động
  const me = await request("GET", "/auth/me", token);

  assert.equal(me.status, 200);
  assert.equal(me.body.id, account.id);
  assert.equal(me.body.role, "admin");

  pass("08 - Admin profile accessible");

  // 09. Admin truy cập API quản trị
  const users = await request("GET", "/users", token);

  const orders = await request("GET", "/orders", token);

  assert.equal(users.status, 200);
  assert.equal(orders.status, 200);

  // Body không hợp lệ phải đến được Validation
  // HTTP 400 thay vì HTTP 403
  const product = await request("POST", "/products", token, {});

  assert.equal(product.status, 400);

  pass("09 - Admin management access allowed");

  // 10. Guest không được quản trị
  const guest = await request("GET", "/users");

  const guestProduct = await request("POST", "/products", undefined, {});

  assert.equal(guest.status, 401);
  assert.equal(guestProduct.status, 401);

  pass("10 - Guest management access denied");
} catch (err) {
  console.error("[FAIL]", err.message);

  process.exitCode = 1;
} finally {
  if (server?.listening) {
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }

  await pool.end();

  console.log(`\nRESULT: ${passed}/10 PASS`);

  if (passed !== 10) {
    process.exitCode = 1;
  }
}
