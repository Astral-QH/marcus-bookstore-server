import pool from "../config/db.js";

import * as User from "../models/user.model.js";

import { hashPassword } from "../utils/password.js";

import { registerSchema } from "../validators/auth.schema.js";

// Tạo tài khoản quản trị viên
async function main() {
  const [rawEmail, fullName = "Quản trị viên"] = process.argv.slice(2);

  // Nhận mật khẩu từ biến môi trường tạm thời
  const password = process.env.MARCUS_ADMIN_PASSWORD;

  delete process.env.MARCUS_ADMIN_PASSWORD;

  if (!rawEmail || !password) {
    throw new Error("Thiếu email hoặc mật khẩu Admin");
  }

  // Kiểm tra dữ liệu đầu vào
  const result = registerSchema.safeParse({
    fullName,
    email: rawEmail,
    password,
  });

  if (!result.success) {
    throw new Error(
      result.error.issues.map((issue) => issue.message).join("; "),
    );
  }

  const { fullName: name, email, password: validPassword } = result.data;

  // Kiểm tra tài khoản đã tồn tại
  const existing = await User.findByEmail(email);

  if (existing) {
    // Không tự ý nâng quyền Customer
    if (existing.role !== "admin") {
      throw new Error(
        "Email đang thuộc tài khoản Customer. Hãy sử dụng email khác.",
      );
    }

    console.log("Tài khoản Admin đã tồn tại.");

    console.log("Không thay đổi mật khẩu hoặc quyền hiện tại.");

    return;
  }

  // Băm mật khẩu bằng bcrypt
  const passwordHash = await hashPassword(validPassword);

  // Tạo tài khoản Admin
  const admin = await User.create({
    fullName: name,
    email,
    passwordHash,
    role: "admin",
  });

  // Chỉ hiển thị thông tin công khai
  console.log("\nĐã tạo tài khoản Admin thành công!");

  console.table({
    id: admin.id,
    fullName: admin.fullName,
    email: admin.email,
    role: admin.role,
  });
}

try {
  await main();
} catch (err) {
  console.error("[FAIL]", err.message);

  process.exitCode = 1;
} finally {
  await pool.end();
}
