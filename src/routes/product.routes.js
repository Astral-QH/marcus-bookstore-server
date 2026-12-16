import { Router } from "express";

import * as productController from "../controllers/product.controller.js";

import { validate } from "../middlewares/validate.js";

import { requireAuth, requireRole } from "../middlewares/auth.js";

import {
  idParamSchema,
  productQuerySchema,
  productSchema,
  productUpdateSchema,
  productStockSchema,
} from "../validators/product.schema.js";

const router = Router();

const adminOnly = [requireAuth, requireRole("admin")];

// 1. Lấy danh sách sản phẩm - Công khai
router.get(
  "/",
  validate(productQuerySchema, "query"),
  productController.getAll,
);

// 2. Lấy chi tiết sản phẩm - Công khai
router.get(
  "/:id",
  validate(idParamSchema, "params"),
  productController.getById,
);

// 3. Thêm sản phẩm - Admin
router.post(
  "/",
  ...adminOnly,
  validate(productSchema),
  productController.create,
);

// 4. Cập nhật sản phẩm - Admin
router.put(
  "/:id",
  ...adminOnly,
  validate(idParamSchema, "params"),
  validate(productUpdateSchema),
  productController.update,
);

// 5. Cập nhật tồn kho - Admin
router.patch(
  "/:id/stock",
  ...adminOnly,
  validate(idParamSchema, "params"),
  validate(productStockSchema),
  productController.updateStock,
);

// 6. Xóa sản phẩm - Admin
router.delete(
  "/:id",
  ...adminOnly,
  validate(idParamSchema, "params"),
  productController.remove,
);

export default router;
