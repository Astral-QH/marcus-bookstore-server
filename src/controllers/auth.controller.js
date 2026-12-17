import * as User from "../models/user.model.js";

import {
  hashPassword,
  verifyPassword,
  isLegacyPasswordHash,
} from "../utils/password.js";

import { signToken } from "../utils/token.js";
import { HttpError } from "../utils/HttpError.js";

// 1. Đăng ký tài khoản
// POST /api/auth/register
export async function register(req, res) {
  const { fullName, email, password } = req.valid.body;

  // Kiểm tra email đã tồn tại
  const existingUser = await User.findByEmail(email);

  if (existingUser) {
    throw new HttpError(409, "Email đã được đăng ký");
  }

  // Băm mật khẩu bằng bcrypt
  const passwordHash = await hashPassword(password);

  let user;

  try {
    // Đăng ký chỉ được tạo tài khoản Customer
    user = await User.create({
      fullName,
      email,
      passwordHash,
      role: "customer",
    });
  } catch (err) {
    // Xử lý trường hợp đăng ký trùng đồng thời
    if (err.code === "ER_DUP_ENTRY") {
      throw new HttpError(409, "Email đã được đăng ký");
    }

    throw err;
  }

  // Tạo JWT sau khi đăng ký thành công
  const token = signToken(user);

  res.status(201).json({
    user,
    token,
  });
}

// 2. Đăng nhập
// POST /api/auth/login
export async function login(req, res) {
  const { email, password } = req.valid.body;

  let found = await User.findByEmail(email);

  // Sử dụng chung thông báo lỗi
  if (!found || !(await verifyPassword(password, found.passwordHash))) {
    throw new HttpError(401, "Email hoặc mật khẩu không đúng");
  }

  // Nâng cấp mật khẩu scrypt cũ sang bcrypt
  // Chỉ nâng cấp nếu mật khẩu không quá 72 byte
  if (
    isLegacyPasswordHash(found.passwordHash) &&
    Buffer.byteLength(password, "utf8") <= 72
  ) {
    const newHash = await hashPassword(password);

    const upgraded = await User.upgradePasswordHash(
      found.id,
      found.passwordHash,
      newHash,
    );

    // Nếu mật khẩu đã thay đổi đồng thời,
    // kiểm tra lại tài khoản trước khi cấp JWT
    if (!upgraded) {
      found = await User.findByEmail(email);

      if (!found || !(await verifyPassword(password, found.passwordHash))) {
        throw new HttpError(401, "Email hoặc mật khẩu không đúng");
      }
    }
  }

  // Loại bỏ passwordHash khỏi dữ liệu trả về
  const { passwordHash: _omit, ...user } = found;

  const token = signToken(user);

  res.json({
    user,
    token,
  });
}

// 3. Lấy thông tin tài khoản đang đăng nhập
// GET /api/auth/me
export async function me(req, res) {
  res.json(req.user);
}

// 4. Đổi mật khẩu
// PUT /api/auth/password
export async function changePassword(req, res) {
  const { oldPassword, newPassword } = req.valid.body;

  // Lấy thông tin từ tài khoản đã xác thực
  const account = await User.findByIdWithPassword(req.user.id);

  if (!account) {
    throw new HttpError(401, "Tài khoản không còn tồn tại");
  }

  // Kiểm tra mật khẩu hiện tại
  const valid = await verifyPassword(oldPassword, account.passwordHash);

  if (!valid) {
    throw new HttpError(400, "Mật khẩu hiện tại không đúng");
  }

  // Băm mật khẩu mới bằng bcrypt
  const newHash = await hashPassword(newPassword);

  // Cập nhật khi mật khẩu cũ chưa bị thay đổi
  const updated = await User.upgradePasswordHash(
    account.id,
    account.passwordHash,
    newHash,
  );

  if (!updated) {
    throw new HttpError(409, "Mật khẩu đã thay đổi. Vui lòng thử lại");
  }

  res.json({
    message: "Đổi mật khẩu thành công.",
  });
}
