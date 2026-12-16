import { Router } from "express";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { requireAuth } from "../../common/middleware/authenticate.js";
import { validateParams } from "../../common/middleware/validate.js";
import * as analyticsController from "./controller.js";
import { analyticsUserParamsSchema } from "./schemas.js";

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

analyticsRouter.get("/me", asyncHandler(analyticsController.me));
analyticsRouter.get(
  "/users/:id",
  validateParams(analyticsUserParamsSchema),
  asyncHandler(analyticsController.userAnalytics),
);
