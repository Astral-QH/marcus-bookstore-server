
import { Router } from "express";

import * as orderController
  from "../controllers/order.controller.js";

import { validate }
  from "../middlewares/validate.js";

import {
  requireAuth,
  requireRole,
} from "../middlewares/auth.js";

import {
  orderSchema,
  orderQuerySchema,
  orderStatusUpdateSchema,
} from "../validators/order.schema.js";

import { idParamSchema }
  from "../validators/product.schema.js";

const router = Router();

// Mọi API đơn hàng đều cần đăng nhập
router.use(requireAuth);

const adminOnly = requireRole("admin");

// 1. Lấy tất cả đơn hàng - Admin
router.get(
  "/",
  adminOnly,
  validate(orderQuerySchema, "query"),
  orderController.getAll,
);

// 2. Tạo đơn hàng
router.post(
  "/",
  validate(orderSchema),
  orderController.create,
);

// 3. Lấy đơn hàng của tôi
// Phải khai báo trước /:id
router.get(
  "/my",
  orderController.getMine,
);

// 4. Lấy chi tiết đơn hàng
// Kiểm tra quyền sở hữu trong Controller
router.get(
  "/:id",
  validate(idParamSchema, "params"),
  orderController.getById,
);

// 5. Cập nhật trạng thái - Admin
router.patch(
  "/:id/status",
  adminOnly,
  validate(idParamSchema, "params"),
  validate(orderStatusUpdateSchema),
  orderController.updateStatus,
);

// 6. Xóa đơn hàng đã hủy - Admin
router.delete(
  "/:id",
  adminOnly,
  validate(idParamSchema, "params"),
  orderController.remove,
);

export default router;
