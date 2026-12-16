import { Router } from "express";

import * as userController from "../controllers/user.controller.js";

import { validate } from "../middlewares/validate.js";

import { requireAuth, requireRole } from "../middlewares/auth.js";

import { userSchema, userUpdateSchema } from "../validators/user.schema.js";

import { idParamSchema } from "../validators/product.schema.js";

const router = Router();

// Toàn bộ API quản lý người dùng
// chỉ dành cho Admin
router.use(requireAuth, requireRole("admin"));

// Lấy danh sách khách hàng
router.get("/", userController.getAll);

// Lấy chi tiết khách hàng
router.get("/:id", validate(idParamSchema, "params"), userController.getById);

// Thêm khách hàng
router.post("/", validate(userSchema), userController.create);

// Cập nhật khách hàng
router.put(
  "/:id",
  validate(idParamSchema, "params"),
  validate(userUpdateSchema),
  userController.update,
);

// Xóa khách hàng
router.delete("/:id", validate(idParamSchema, "params"), userController.remove);

export default router;
