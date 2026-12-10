
import { Router } from "express";

import * as productController
  from "../controllers/product.controller.js";

import { validate }
  from "../middlewares/validate.js";

import {
  idParamSchema,
  productQuerySchema,
  productSchema,
  productUpdateSchema,
  productStockSchema,
} from "../validators/product.schema.js";

const router = Router();

// Lấy danh sách sản phẩm
router.get(
  "/",
  validate(productQuerySchema, "query"),
  productController.getAll,
);

// Lấy chi tiết sản phẩm
router.get(
  "/:id",
  validate(idParamSchema, "params"),
  productController.getById,
);

// Thêm sản phẩm
router.post(
  "/",
  validate(productSchema),
  productController.create,
);

// Cập nhật sản phẩm
router.put(
  "/:id",
  validate(idParamSchema, "params"),
  validate(productUpdateSchema),
  productController.update,
);

// Cập nhật tồn kho
router.patch(
  "/:id/stock",
  validate(idParamSchema, "params"),
  validate(productStockSchema),
  productController.updateStock,
);

// Xóa sản phẩm
router.delete(
  "/:id",
  validate(idParamSchema, "params"),
  productController.remove,
);

export default router;
