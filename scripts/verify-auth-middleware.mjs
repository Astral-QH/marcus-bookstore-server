import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import jwt from "jsonwebtoken";

import pool from "../src/config/db.js";

import * as User from "../src/models/user.model.js";

import { requireAuth, requireRole } from "../src/middlewares/auth.js";

import { signToken } from "../src/utils/token.js";

import { hashPassword } from "../src/utils/password.js";

const runId = randomUUID();

const customerEmail = `lab8-customer-${runId}@example.com`;

const adminEmail = `lab8-admin-${runId}@example.com`;

let passed = 0;

function pass(name) {
  passed++;
  console.log(`[PASS] ${name}`);
}

function checkStatus(status) {
  return (err) => err.status === status;
}

// Giả lập HTTP Request
function createRequest(token) {
  return {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  };
}

// Kiểm tra requireAuth
async function authenticate(token) {
  const req = createRequest(token);

  let nextCalled = false;

  await requireAuth(req, {}, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);

  return req;
}

// Kiểm tra requireRole
function authorize(req, ...roles) {
  let nextCalled = false;

  requireRole(...roles)(req, {}, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
}

try {
  // Tạo hai tài khoản kiểm thử
  const passwordHash = await hashPassword("Lab8Test123");

  const customer = await User.create({
    fullName: "Lab 8 Test Customer",
    email: customerEmail,
    passwordHash,
    role: "customer",
  });

  const admin = await User.create({
    fullName: "Lab 8 Test Admin",
    email: adminEmail,
    passwordHash,
    role: "admin",
  });

  const customerToken = signToken(customer);
  const adminToken = signToken(admin);

  // 01. Không có token
  await assert.rejects(() => authenticate(), checkStatus(401));

  pass("01 - Missing token returns 401");

  // 02. Header không đúng định dạng Bearer
  await assert.rejects(
    () =>
      requireAuth(
        {
          headers: {
            authorization: `Basic ${customerToken}`,
          },
        },
        {},
        () => {},
      ),
    checkStatus(401),
  );

  pass("02 - Invalid authorization scheme");

  // 03. Token không hợp lệ
  await assert.rejects(() => authenticate("invalid-token"), checkStatus(401));

  pass("03 - Invalid token returns 401");

  // 04. Token hết hạn
  const expiredToken = jwt.sign(
    {
      sub: customer.id,
      role: "customer",
    },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: -1,
    },
  );

  await assert.rejects(() => authenticate(expiredToken), checkStatus(401));

  pass("04 - Expired token returns 401");

  // 05. Xác thực Customer
  const customerReq = await authenticate(customerToken);

  assert.equal(customerReq.user.id, customer.id);

  assert.equal(customerReq.user.role, "customer");

  pass("05 - Customer authentication succeeds");

  // 06. Xác thực Admin
  const adminReq = await authenticate(adminToken);

  assert.equal(adminReq.user.id, admin.id);
  assert.equal(adminReq.user.role, "admin");

  pass("06 - Admin authentication succeeds");

  // 07. Không rò rỉ mật khẩu
  for (const req of [customerReq, adminReq]) {
    for (const key of ["password", "passwordHash", "password_hash"]) {
      assert.equal(key in req.user, false);
    }
  }

  pass("07 - No password leak in req.user");

  // 08. Customer không được truy cập API Admin
  assert.throws(() => authorize(customerReq, "admin"), checkStatus(403));

  pass("08 - Customer denied admin access");

  // 09. Admin được truy cập API Admin
  authorize(adminReq, "admin");

  pass("09 - Admin access allowed");

  // 10. Middleware hỗ trợ nhiều vai trò
  authorize(customerReq, "customer", "admin");
  authorize(adminReq, "customer", "admin");

  pass("10 - Multiple allowed roles");

  // 11. Không có req.user
  assert.throws(() => authorize({}, "admin"), checkStatus(403));

  pass("11 - Missing req.user denied");

  // 12. Quyền hiện tại trong DB được ưu tiên
  // Giả lập JWT còn ghi quyền admin cũ
  const staleRoleToken = signToken({
    id: customer.id,
    role: "admin",
  });

  const staleReq = await authenticate(staleRoleToken);

  assert.equal(staleReq.user.role, "customer");

  assert.throws(() => authorize(staleReq, "admin"), checkStatus(403));

  pass("12 - Current database role enforced");

  // 13. Tài khoản đã bị xóa
  await pool.execute(
    `DELETE FROM users
     WHERE id = ? AND email = ?`,
    [customer.id, customerEmail],
  );

  await assert.rejects(() => authenticate(customerToken), checkStatus(401));

  pass("13 - Deleted account token rejected");
} catch (err) {
  console.error("[FAIL]", err.message);

  process.exitCode = 1;
} finally {
  try {
    // Chỉ xóa hai tài khoản kiểm thử
    await pool.execute(
      `DELETE FROM users
       WHERE email IN (?, ?)`,
      [customerEmail, adminEmail],
    );

    assert.equal(await User.findByEmail(customerEmail), undefined);

    assert.equal(await User.findByEmail(adminEmail), undefined);

    pass("14 - Test accounts cleaned up");
  } catch (err) {
    console.error("[FAIL] Cleanup:", err.message);

    process.exitCode = 1;
  } finally {
    await pool.end();
  }

  console.log(`\nRESULT: ${passed}/14 PASS`);

  if (passed !== 14) {
    process.exitCode = 1;
  }
}
