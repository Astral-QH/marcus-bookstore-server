import { Router } from "express";

import * as userController from "../controllers/user.controller.js";

import { validate } from "../middlewares/validate.js";

import { userSchema, userUpdateSchema } from "../validators/user.schema.js";

import { idParamSchema } from "../validators/product.schema.js";

const router = Router();

router.get("/", userController.getAll);

router.get("/:id", validate(idParamSchema, "params"), userController.getById);

router.post("/", validate(userSchema), userController.create);

router.put(
  "/:id",
  validate(idParamSchema, "params"),
  validate(userUpdateSchema),
  userController.update,
);

router.delete("/:id", validate(idParamSchema, "params"), userController.remove);

export default router;
