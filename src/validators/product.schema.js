import { z } from "zod";

// Giới hạn kiểu dữ liệu trong MariaDB
const MAX_INT = 2147483647;
const MAX_UNSIGNED_INT = 4294967295;

// Schema dùng chung cho giá và tồn kho
const priceSchema = z
  .number()
  .int("Giá phải là số nguyên")
  .min(0, "Giá không được âm")
  .max(MAX_UNSIGNED_INT, "Giá vượt giới hạn cho phép");

const stockSchema = z
  .number()
  .int("Tồn kho phải là số nguyên")
  .min(0, "Tồn kho không được âm")
  .max(MAX_UNSIGNED_INT, "Tồn kho vượt giới hạn cho phép");

const positiveIdSchema = z
  .number()
  .int()
  .positive("ID phải là số nguyên dương")
  .max(MAX_INT);

// Chuyển tham số URL từ chuỗi sang số
const numericParamSchema = z
  .string()
  .regex(/^\d+$/, "Giá trị phải là số nguyên dương")
  .transform(Number)
  .pipe(positiveIdSchema);

// Các thuộc tính sản phẩm dùng chung
const productFields = {
  name: z.string().trim().min(2, "Tên sản phẩm tối thiểu 2 ký tự").max(200),

  price: priceSchema,

  stock: stockSchema,

  categoryId: positiveIdSchema,

  image: z.string().trim().max(500),

  description: z.string().trim().max(2000),
};

// 1. Schema thêm sản phẩm
export const productSchema = z.strictObject({
  ...productFields,

  stock: stockSchema.default(0),

  image: productFields.image.default(""),

  description: productFields.description.default(""),
});

// 2. Schema cập nhật sản phẩm
export const productUpdateSchema = z
  .strictObject(productFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Phải cung cấp ít nhất một thuộc tính cập nhật",
  });

// 3. Schema cập nhật tồn kho
export const productStockSchema = z.strictObject({
  stock: stockSchema,
});


// Chuyển tham số giá và tồn kho từ chuỗi sang số
const unsignedQuerySchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(
    z.number().int().min(0).max(MAX_UNSIGNED_INT),
  );

// Schema tìm kiếm, lọc và phân trang
export const productQuerySchema = z.strictObject({
  keyword: z.string().trim().max(200).optional(),

  categoryId: numericParamSchema.optional(),

  sort: z.enum([
    "newest",
    "id_asc",
    "price_asc",
    "price_desc",
    "stock_asc",
  ]).default("newest"),

  page: numericParamSchema.default(1),

  limit: numericParamSchema
    .pipe(z.number().max(50))
    .default(12),

  maxPrice: unsignedQuerySchema.optional(),

  minStock: unsignedQuerySchema.optional(),

  maxStock: unsignedQuerySchema.optional(),
});

// 5. Schema kiểm tra ID trên URL
export const idParamSchema = z.strictObject({
  id: numericParamSchema,
});
