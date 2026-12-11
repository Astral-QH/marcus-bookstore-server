import { z } from "zod";

// Kiểm tra dữ liệu danh mục
export const categorySchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, "Tên danh mục tối thiểu 2 ký tự")
    .max(100, "Tên danh mục tối đa 100 ký tự"),
});
