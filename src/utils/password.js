
import bcrypt from "bcryptjs";

import {
  scrypt,
  timingSafeEqual,
} from "node:crypto";

import { promisify } from "node:util";
import { HttpError } from "./HttpError.js";

const scryptAsync = promisify(scrypt);

const SALT_ROUNDS = 10;

// Cấu hình scrypt từ Lab 7
const SCRYPT_OPTIONS = {
  N: 32768,
  r: 8,
  p: 3,
  maxmem: 64 * 1024 * 1024,
};

// 1. Băm mật khẩu mới bằng bcrypt
export async function hashPassword(password) {
  if (
    typeof password !== "string" ||
    password.length === 0
  ) {
    throw new HttpError(
      400,
      "Mật khẩu không hợp lệ",
    );
  }

  // bcrypt chỉ xử lý tối đa 72 byte
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new HttpError(
      400,
      "Mật khẩu không được vượt quá 72 byte",
    );
  }

  return bcrypt.hash(password, SALT_ROUNDS);
}

// 2. Nhận diện mật khẩu scrypt từ Lab 7
export function isLegacyPasswordHash(passwordHash) {
  return (
    typeof passwordHash === "string" &&
    passwordHash.startsWith("scrypt$")
  );
}

// 3. Kiểm tra mật khẩu
export async function verifyPassword(
  password,
  passwordHash,
) {
  if (
    typeof password !== "string" ||
    typeof passwordHash !== "string"
  ) {
    return false;
  }

  // Tài khoản mới sử dụng bcrypt
  if (/^\$2[aby]\$\d{2}\$/.test(passwordHash)) {
    if (Buffer.byteLength(password, "utf8") > 72) {
      return false;
    }

    return bcrypt.compare(password, passwordHash);
  }

  // Tương thích tài khoản cũ sử dụng scrypt
  if (isLegacyPasswordHash(passwordHash)) {
    const parts = passwordHash.split("$");

    if (parts.length !== 6) return false;

    const [, N, r, p, saltHex, keyHex] = parts;

    if (
      Number(N) !== SCRYPT_OPTIONS.N ||
      Number(r) !== SCRYPT_OPTIONS.r ||
      Number(p) !== SCRYPT_OPTIONS.p ||
      !/^[a-f0-9]{32}$/i.test(saltHex) ||
      !/^[a-f0-9]{128}$/i.test(keyHex)
    ) {
      return false;
    }

    const salt = Buffer.from(saltHex, "hex");
    const expectedKey = Buffer.from(keyHex, "hex");

    const actualKey = await scryptAsync(
      password,
      salt,
      64,
      SCRYPT_OPTIONS,
    );

    return timingSafeEqual(actualKey, expectedKey);
  }

  return false;
}
