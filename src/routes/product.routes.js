
import { Router } from "express";

import * as productController
  from "../controllers/product.controller.js";

const router = Router();

// Lấy danh sách sản phẩm
router.get("/", productController.getAll);

// Lấy chi tiết sản phẩm
router.get("/:id", productController.getById);

// Thêm sản phẩm
router.post("/", productController.create);

// Cập nhật sản phẩm
router.put("/:id", productController.update);

// Cập nhật tồn kho
router.patch("/:id/stock", productController.updateStock);

// Xóa sản phẩm
router.delete("/:id", productController.remove);

export default router;