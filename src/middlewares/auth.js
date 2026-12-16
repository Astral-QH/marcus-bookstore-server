import * as User from "../models/user.model.js";

import { verifyToken } from "../utils/token.js";
import { HttpError } from "../utils/HttpError.js";

// 1. Middleware xác thực người dùng
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";

  // Kiểm tra định dạng Authorization: Bearer token
  const match = /^Bearer\s+(\S+)$/i.exec(header);

  if (!match) {
    throw new HttpError(401, "Bạn cần đăng nhập");
  }

  const token = match[1];

  let payload;

  // Xác minh chữ ký và thời hạn JWT
  try {
    payload = verifyToken(token);
  } catch {
    throw new HttpError(401, "Phiên đăng nhập không hợp lệ hoặc đã hết hạn");
  }

  // Lấy thông tin tài khoản hiện tại từ MySQL
  const user = await User.findById(payload.sub);

  if (!user) {
    throw new HttpError(401, "Tài khoản không còn tồn tại");
  }

  // Gắn thông tin người dùng vào request
  // Không chứa passwordHash
  req.user = user;

  next();
}

// 2. Middleware phân quyền
export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new HttpError(403, "Bạn không có quyền thực hiện thao tác này");
    }

    next();
  };
