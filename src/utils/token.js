import jwt from "jsonwebtoken";

// Kiểm tra cấu hình JWT Secret
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET phải có ít nhất 32 ký tự");
  }

  return secret;
}

// 1. Tạo JWT cho người dùng
export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    getJwtSecret(),
    {
      algorithm: "HS256",

      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    },
  );
}

// 2. Xác minh JWT
export function verifyToken(token) {
  const payload = jwt.verify(token, getJwtSecret(), {
    algorithms: ["HS256"],
  });

  // Kiểm tra cấu trúc dữ liệu trong token
  if (
    typeof payload !== "object" ||
    payload === null ||
    !Number.isSafeInteger(payload.sub) ||
    payload.sub <= 0 ||
    !["customer", "admin"].includes(payload.role)
  ) {
    throw new Error("JWT không hợp lệ");
  }

  return payload;
}
