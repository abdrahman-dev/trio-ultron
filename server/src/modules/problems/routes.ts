import { Router } from "express";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { requireAuth } from "../../common/middleware/authenticate.js";
import { validateParams, validateQuery } from "../../common/middleware/validate.js";
import * as problemsController from "./controller.js";
import {
  problemIdParamsSchema,
  problemListQuerySchema,
  recommendationQuerySchema,
} from "./schemas.js";

export const problemsRouter = Router();

problemsRouter.use(requireAuth);

problemsRouter.get("/", validateQuery(problemListQuerySchema), asyncHandler(problemsController.list));
problemsRouter.get(
  "/recommended",
  validateQuery(recommendationQuerySchema),
  asyncHandler(problemsController.recommended),
);
problemsRouter.get("/tags", asyncHandler(problemsController.tags));
problemsRouter.get(
  "/:id",
  validateParams(problemIdParamsSchema),
  asyncHandler(problemsController.details),
);
