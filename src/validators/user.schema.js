import { z } from "zod";

const userFields = {
  fullName: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(100),

  email: z.string().trim().toLowerCase().max(150).email("Email không hợp lệ"),

  password: z
    .string()
    .min(12, "Mật khẩu tối thiểu 12 ký tự")
    .max(128, "Mật khẩu tối đa 128 ký tự"),
};

// Thêm người dùng
export const userSchema = z.strictObject(userFields);

// Cập nhật người dùng
export const userUpdateSchema = z
  .strictObject(userFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Phải cung cấp ít nhất một thuộc tính cập nhật",
  });
