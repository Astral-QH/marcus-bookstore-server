import { Router } from "express";

import * as categoryController from "../controllers/category.controller.js";

import { validate } from "../middlewares/validate.js";

import { categorySchema } from "../validators/category.schema.js";

import { idParamSchema } from "../validators/product.schema.js";

const router = Router();

router.get("/", categoryController.getAll);

router.get(
  "/:id",
  validate(idParamSchema, "params"),
  categoryController.getById,
);

router.post("/", validate(categorySchema), categoryController.create);

router.put(
  "/:id",
  validate(idParamSchema, "params"),
  validate(categorySchema),
  categoryController.update,
);

router.delete(
  "/:id",
  validate(idParamSchema, "params"),
  categoryController.remove,
);

export default router;
