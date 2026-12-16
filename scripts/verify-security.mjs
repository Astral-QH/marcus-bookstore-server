import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { spawnSync } from "node:child_process";

import app from "../src/app.js";
import pool from "../src/config/db.js";

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

let server;
let base;
let passed = 0;

function pass(name) {
  passed++;
  console.log(`[PASS] ${name}`);
}

// Kiểm tra app.js từ chối JWT Secret không hợp lệ
function assertInvalidSecret(code) {
  const child = spawnSync(
    process.execPath,
    [
      "--env-file=.env",
      "--input-type=module",
      "-e",
      `${code}; await import('./src/app.js');`,
    ],
    {
      encoding: "utf8",
      timeout: 10000,
      windowsHide: true,
    },
  );

  assert.ok(Number.isInteger(child.status) && child.status !== 0);

  assert.match(child.stderr, /Thiếu JWT_SECRET/);
}

async function request(path, options = {}) {
  return fetch(`${base}${path}`, {
    ...options,
    signal: AbortSignal.timeout(10000),
  });
}

try {
  // 01. JWT Secret bị thiếu
  assertInvalidSecret("delete process.env.JWT_SECRET");

  pass("01 - Missing JWT secret rejected");

  // 02. JWT Secret quá ngắn
  assertInvalidSecret("process.env.JWT_SECRET = 'short'");

  pass("02 - Short JWT secret rejected");

  // Khởi động Express trên cổng tạm thời
  server = app.listen(0, "127.0.0.1");

  await once(server, "listening");

  base = `http://127.0.0.1:${server.address().port}/api`;

  // 03. Health API
  const health = await request("/health");

  assert.equal(health.status, 200);

  const healthBody = await health.json();

  assert.equal(healthBody.status, "ok");

  pass("03 - Health API accessible");

  // 04. Helmet chống MIME sniffing
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");

  pass("04 - MIME sniffing protection");

  // 05. Helmet chống clickjacking
  assert.equal(health.headers.get("x-frame-options"), "SAMEORIGIN");

  pass("05 - Clickjacking protection");

  // 06. Content Security Policy
  assert.ok(health.headers.get("content-security-policy"));

  pass("06 - Content Security Policy enabled");

  // 07. Không lộ X-Powered-By
  assert.equal(health.headers.get("x-powered-by"), null);

  pass("07 - X-Powered-By removed");

  // 08. CORS đúng origin
  const corsResponse = await request("/health", {
    headers: {
      Origin: CLIENT_URL,
    },
  });

  assert.equal(
    corsResponse.headers.get("access-control-allow-origin"),
    CLIENT_URL,
  );

  await corsResponse.text();

  pass("08 - Allowed frontend origin");

  // 09. Origin khác không được cấp quyền CORS
  const foreignOrigin = "https://unauthorized.example";

  const foreignResponse = await request("/health", {
    headers: {
      Origin: foreignOrigin,
    },
  });

  assert.notEqual(
    foreignResponse.headers.get("access-control-allow-origin"),
    foreignOrigin,
  );

  await foreignResponse.text();

  pass("09 - Foreign origin not authorized");

  // 10. CORS Preflight cho JWT
  const preflight = await request("/auth/me", {
    method: "OPTIONS",

    headers: {
      Origin: CLIENT_URL,

      "Access-Control-Request-Method": "GET",

      "Access-Control-Request-Headers": "authorization,content-type",
    },
  });

  assert.equal(preflight.status, 204);

  const allowedHeaders =
    preflight.headers.get("access-control-allow-headers")?.toLowerCase() || "";

  assert.ok(allowedHeaders.includes("authorization"));

  assert.ok(allowedHeaders.includes("content-type"));

  pass("10 - Authorization header allowed");

  // 11. JSON sai cú pháp
  const invalidJson = await request("/auth/register", {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: '{"fullName":',
  });

  assert.equal(invalidJson.status, 400);

  await invalidJson.text();

  pass("11 - Malformed JSON returns 400");

  // 12. JSON vượt quá giới hạn 100 KB
  const oversized = await request("/auth/register", {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      data: "x".repeat(110 * 1024),
    }),
  });

  assert.equal(oversized.status, 413);

  await oversized.text();

  pass("12 - Oversized body returns 413");

  // 13. Mười lần đăng nhập sai
  // Sử dụng email ngẫu nhiên không tồn tại
  const testEmail = `security-${randomUUID()}@example.com`;

  const loginInput = JSON.stringify({
    email: testEmail,
    password: "WrongPassword123",
  });

  for (let i = 0; i < 10; i++) {
    const response = await request("/auth/login", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: loginInput,
    });

    assert.equal(response.status, 401, `Login attempt ${i + 1}`);

    await response.text();
  }

  pass("13 - First ten failed logins return 401");

  // 14. Lần đăng nhập thứ 11 bị giới hạn
  const limited = await request("/auth/login", {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: loginInput,
  });

  assert.equal(limited.status, 429);

  const limitedBody = await limited.json();

  assert.equal(limitedBody.message, "Thử quá nhiều lần, vui lòng đợi 15 phút");

  pass("14 - Login rate limit returns 429");

  // 15. API công khai vẫn hoạt động
  const products = await request("/products");

  assert.equal(products.status, 200);

  const productData = await products.json();

  assert.ok(Array.isArray(productData.items));

  const categories = await request("/categories");

  assert.equal(categories.status, 200);

  const categoryData = await categories.json();

  assert.ok(Array.isArray(categoryData));

  pass("15 - Public APIs remain accessible");

  // 16. API bảo vệ vẫn yêu cầu xác thực
  const protectedResponse = await request("/orders/my");

  assert.equal(protectedResponse.status, 401);

  await protectedResponse.text();

  pass("16 - Protected APIs still enforce auth");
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

  console.log(`\nRESULT: ${passed}/16 PASS`);

  if (passed !== 16) {
    process.exitCode = 1;
  }
}
