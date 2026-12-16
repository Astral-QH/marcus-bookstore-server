import assert from "node:assert/strict";

import { randomUUID, randomBytes, scrypt } from "node:crypto";

import { promisify } from "node:util";

import pool from "../src/config/db.js";

import * as Auth from "../src/controllers/auth.controller.js";

import * as User from "../src/models/user.model.js";

import { verifyToken } from "../src/utils/token.js";

const scryptAsync = promisify(scrypt);

const email = `lab8-test-${randomUUID()}@example.com`;

const password = "Lab8Test123";

let passed = 0;
let testAccountId;

// Giả lập Express Response
async function invoke(handler, req) {
  const res = {
    statusCode: 200,
    body: undefined,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(data) {
      this.body = data;
      return this;
    },
  };

  await handler(req, res);

  return res;
}

function pass(name) {
  passed++;
  console.log(`[PASS] ${name}`);
}

function checkError(status, message) {
  return (err) => err.status === status && err.message === message;
}

const registerRequest = {
  valid: {
    body: {
      fullName: "Lab 8 Test Account",
      email,
      password,
    },
  },
};

const loginRequest = {
  valid: {
    body: {
      email,
      password,
    },
  },
};

try {
  // 01. Đăng ký thành công
  const registered = await invoke(Auth.register, registerRequest);

  testAccountId = registered.body.user.id;

  assert.equal(registered.statusCode, 201);
  pass("01 - Register status 201");

  // 02. Tài khoản chỉ có quyền Customer
  assert.equal(registered.body.user.role, "customer");

  pass("02 - Default customer role");

  // 03. Mật khẩu lưu bằng bcrypt
  const stored = await User.findByEmail(email);

  assert.match(stored.passwordHash, /^\$2[aby]\$10\$/);

  pass("03 - Password stored as bcrypt");

  // 04. Không trả về mật khẩu
  assert.equal("passwordHash" in registered.body.user, false);

  assert.equal("password" in registered.body.user, false);

  pass("04 - Register has no password leak");

  // 05. JWT đăng ký hợp lệ
  const registerPayload = verifyToken(registered.body.token);

  assert.equal(registerPayload.sub, testAccountId);

  assert.equal(registerPayload.role, "customer");

  pass("05 - Register JWT is valid");

  // 06. Email trùng
  await assert.rejects(
    () => invoke(Auth.register, registerRequest),
    checkError(409, "Email đã được đăng ký"),
  );

  pass("06 - Duplicate email returns 409");

  // 07. Đăng nhập đúng
  const loggedIn = await invoke(Auth.login, loginRequest);

  assert.equal(loggedIn.statusCode, 200);

  assert.equal(loggedIn.body.user.id, testAccountId);

  pass("07 - Login succeeds");

  // 08. JWT đăng nhập hợp lệ
  assert.equal(verifyToken(loggedIn.body.token).sub, testAccountId);

  pass("08 - Login JWT is valid");

  // 09. Không rò rỉ mật khẩu khi đăng nhập
  assert.equal("passwordHash" in loggedIn.body.user, false);

  pass("09 - Login has no password leak");

  // 10. Sai mật khẩu
  await assert.rejects(
    () =>
      invoke(Auth.login, {
        valid: {
          body: {
            email,
            password: "WrongPassword123",
          },
        },
      }),
    checkError(401, "Email hoặc mật khẩu không đúng"),
  );

  pass("10 - Wrong password returns 401");

  // 11. Email không tồn tại
  await assert.rejects(
    () =>
      invoke(Auth.login, {
        valid: {
          body: {
            email: `${randomUUID()}@example.com`,
            password,
          },
        },
      }),
    checkError(401, "Email hoặc mật khẩu không đúng"),
  );

  pass("11 - Unknown email returns 401");

  // 12. Controller me
  const me = await invoke(Auth.me, {
    user: loggedIn.body.user,
  });

  assert.equal(me.body.id, testAccountId);

  assert.equal("passwordHash" in me.body, false);

  pass("12 - Me returns public user");

  // 13. Giả lập mật khẩu scrypt từ Lab 7
  const salt = randomBytes(16);

  const key = await scryptAsync(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });

  const legacyHash = [
    "scrypt",
    32768,
    8,
    3,
    salt.toString("hex"),
    key.toString("hex"),
  ].join("$");

  // Chỉ thay đổi tài khoản kiểm thử
  await pool.execute(
    `UPDATE users
     SET password_hash = ?
     WHERE id = ? AND email = ?`,
    [legacyHash, testAccountId, email],
  );

  const legacyLogin = await invoke(Auth.login, loginRequest);

  assert.equal(legacyLogin.body.user.id, testAccountId);

  pass("13 - Legacy scrypt login succeeds");

  // 14. Xác nhận đã nâng cấp sang bcrypt
  const upgraded = await User.findByEmail(email);

  assert.match(upgraded.passwordHash, /^\$2[aby]\$10\$/);

  pass("14 - Legacy password upgraded to bcrypt");
} catch (err) {
  console.error("[FAIL]", err.message);

  process.exitCode = 1;
} finally {
  try {
    // Chỉ xóa tài khoản kiểm thử
    await pool.execute(
      `DELETE FROM users
       WHERE email = ?
         AND role = 'customer'`,
      [email],
    );

    const remaining = await User.findByEmail(email);

    assert.equal(remaining, undefined);

    pass("15 - Test account cleaned up");
  } catch (err) {
    console.error("[FAIL] Cleanup:", err.message);

    process.exitCode = 1;
  } finally {
    await pool.end();
  }

  console.log(`\nRESULT: ${passed}/15 PASS`);

  if (passed !== 15) {
    process.exitCode = 1;
  }
}
