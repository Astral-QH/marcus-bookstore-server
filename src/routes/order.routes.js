import { Router } from "express";

import * as orderController from "../controllers/order.controller.js";

import { validate } from "../middlewares/validate.js";

import {
  orderSchema,
  orderQuerySchema,
  orderStatusUpdateSchema,
} from "../validators/order.schema.js";

import { idParamSchema } from "../validators/product.schema.js";

const router = Router();

// Lấy danh sách đơn hàng
router.get("/", validate(orderQuerySchema, "query"), orderController.getAll);

// Tạo đơn hàng
router.post("/", validate(orderSchema), orderController.create);

// Lấy chi tiết đơn hàng
router.get("/:id", validate(idParamSchema, "params"), orderController.getById);

// Cập nhật trạng thái đơn hàng
router.patch(
  "/:id/status",
  validate(idParamSchema, "params"),
  validate(orderStatusUpdateSchema),
  orderController.updateStatus,
);

// Xóa đơn hàng đã hủy
router.delete(
  "/:id",
  validate(idParamSchema, "params"),
  orderController.remove,
);

export default router;
