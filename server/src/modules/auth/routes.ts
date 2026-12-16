import { Router } from "express";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { requireAuth } from "../../common/middleware/authenticate.js";
import { validateBody } from "../../common/middleware/validate.js";
import * as authController from "./controller.js";
import {
  createAuthRateLimiters,
  type AuthRateLimitOptions,
} from "./rateLimit.js";
import { changePasswordSchema, loginSchema, registerSchema } from "./schemas.js";

export function createAuthRouter(options: AuthRateLimitOptions = {}) {
  const authRouter = Router();
  const rateLimits = createAuthRateLimiters(options);

  authRouter.post(
    "/register",
    rateLimits.register,
    validateBody(registerSchema),
    asyncHandler(authController.register),
  );
  authRouter.post(
    "/login",
    rateLimits.login,
    validateBody(loginSchema),
    rateLimits.loginFailures.wait,
    asyncHandler((req, res) => authController.login(req, res, rateLimits.loginFailures)),
  );
  authRouter.post("/logout", requireAuth, asyncHandler(authController.logout));
  authRouter.post(
    "/change-password",
    rateLimits.changePassword,
    requireAuth,
    validateBody(changePasswordSchema),
    asyncHandler(authController.changePassword),
  );
  authRouter.get("/me", requireAuth, asyncHandler(authController.me));

  return authRouter;
}
