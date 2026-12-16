import { Router } from "express";

import * as categoryController from "../controllers/category.controller.js";

import { validate } from "../middlewares/validate.js";

import { requireAuth, requireRole } from "../middlewares/auth.js";

import { categorySchema } from "../validators/category.schema.js";

import { idParamSchema } from "../validators/product.schema.js";

const router = Router();

const adminOnly = [requireAuth, requireRole("admin")];

// Lấy danh sách danh mục - Công khai
router.get("/", categoryController.getAll);

// Lấy chi tiết danh mục - Công khai
router.get(
  "/:id",
  validate(idParamSchema, "params"),
  categoryController.getById,
);

// Thêm danh mục - Admin
router.post(
  "/",
  ...adminOnly,
  validate(categorySchema),
  categoryController.create,
);

// Cập nhật danh mục - Admin
router.put(
  "/:id",
  ...adminOnly,
  validate(idParamSchema, "params"),
  validate(categorySchema),
  categoryController.update,
);

// Xóa danh mục - Admin
router.delete(
  "/:id",
  ...adminOnly,
  validate(idParamSchema, "params"),
  categoryController.remove,
);

export default router;
