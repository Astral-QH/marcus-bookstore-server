import { z } from "zod";

// Chuẩn hóa và kiểm tra email
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(150, "Email tối đa 150 ký tự")
  .pipe(z.email("Email không hợp lệ"));

// Kiểm tra mật khẩu đăng ký
const passwordSchema = z
  .string()
  .min(8, "Mật khẩu tối thiểu 8 ký tự")
  .regex(/[A-Za-z]/, "Mật khẩu phải có chữ")
  .regex(/\d/, "Mật khẩu phải có số")
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
    message: "Mật khẩu không được vượt quá 72 byte",
  });

// 1. Schema đăng ký tài khoản
export const registerSchema = z.strictObject({
  fullName: z
    .string()
    .trim()
    .min(2, "Họ tên tối thiểu 2 ký tự")
    .max(100, "Họ tên tối đa 100 ký tự"),

  email: emailSchema,

  password: passwordSchema,
});

// 2. Schema đăng nhập
export const loginSchema = z.strictObject({
  email: emailSchema,

  password: z
    .string()
    .min(1, "Nhập mật khẩu")
    .max(128, "Mật khẩu tối đa 128 ký tự"),
});

// 3. Schema đổi mật khẩu
export const changePasswordSchema = z
  .strictObject({
    oldPassword: z
      .string()
      .min(1, "Nhập mật khẩu hiện tại")
      .max(128, "Mật khẩu tối đa 128 ký tự"),

    newPassword: passwordSchema,
  })
  .refine((data) => data.oldPassword !== data.newPassword, {
    message: "Mật khẩu mới phải khác mật khẩu hiện tại",
    path: ["newPassword"],
  });
