import { z } from "zod";

// Kiểm tra từng sản phẩm trong giỏ hàng
const orderItemSchema = z.strictObject({
  productId: z
    .number()
    .int()
    .positive("ID sản phẩm phải là số nguyên dương")
    .max(2147483647),

  quantity: z
    .number()
    .int("Số lượng phải là số nguyên")
    .min(1, "Số lượng tối thiểu là 1")
    .max(99, "Số lượng tối đa là 99"),
});

// Kiểm tra thông tin đặt hàng
export const orderSchema = z.strictObject({
  customerName: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(100),

  phone: z
    .string()
    .trim()
    .regex(/^0\d{9}$/, "Số điện thoại gồm 10 số, bắt đầu bằng 0"),

  address: z.string().trim().min(5, "Địa chỉ quá ngắn").max(255),

  items: z
    .array(orderItemSchema)
    .min(1, "Giỏ hàng đang trống")
    .max(100, "Giỏ hàng tối đa 100 dòng sản phẩm"),
});

// Các trạng thái đơn hàng hợp lệ
export const orderStatusSchema = z.enum([
  "pending",
  "confirmed",
  "shipping",
  "done",
  "cancelled",
]);

// Kiểm tra tham số lọc danh sách đơn hàng
export const orderQuerySchema = z.strictObject({
  status: orderStatusSchema.optional(),
});

// Kiểm tra dữ liệu cập nhật trạng thái đơn hàng
export const orderStatusUpdateSchema = z.strictObject({
  status: orderStatusSchema,
});
