import { Router } from "express";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { requireAuth } from "../../common/middleware/authenticate.js";
import { validateBody } from "../../common/middleware/validate.js";
import * as authController from "./controller.js";
import { loginSchema, registerSchema } from "./schemas.js";

export const authRouter = Router();

authRouter.post(
  "/register",
  validateBody(registerSchema),
  asyncHandler(authController.register),
);
authRouter.post("/login", validateBody(loginSchema), asyncHandler(authController.login));
authRouter.post("/logout", requireAuth, asyncHandler(authController.logout));
authRouter.get("/me", requireAuth, asyncHandler(authController.me));
