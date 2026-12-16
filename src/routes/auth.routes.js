import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import * as authController from "../controllers/auth.controller.js";

import { validate } from "../middlewares/validate.js";

import { requireAuth } from "../middlewares/auth.js";

import { registerSchema, loginSchema } from "../validators/auth.schema.js";

const router = Router();

// Giới hạn đăng nhập:
// Tối đa 10 lần trong 15 phút cho mỗi IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,

  standardHeaders: true,
  legacyHeaders: false,

  message: {
    message: "Thử quá nhiều lần, vui lòng đợi 15 phút",
  },
});

// Đăng ký tài khoản
router.post("/register", validate(registerSchema), authController.register);

// Đăng nhập
router.post(
  "/login",
  loginLimiter,
  validate(loginSchema),
  authController.login,
);

// Lấy thông tin tài khoản hiện tại
router.get("/me", requireAuth, authController.me);

export default router;
