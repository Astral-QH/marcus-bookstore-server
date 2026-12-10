import { Router } from "express";

import * as orderController from "../controllers/order.controller.js";

import { validate } from "../middlewares/validate.js";

import { orderSchema } from "../validators/order.schema.js";

import { idParamSchema } from "../validators/product.schema.js";

const router = Router();

// Tạo đơn hàng
router.post("/", validate(orderSchema), orderController.create);

// Lấy chi tiết đơn hàng
router.get("/:id", validate(idParamSchema, "params"), orderController.getById);

export default router;
