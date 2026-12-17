import { Router } from "express";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { validateBody, validateParams } from "../../common/middleware/validate.js";
import { groupIdParamsSchema } from "../coaching/schemas.js";
import * as teamBuilderController from "./controller.js";
import { teamScoreSchema } from "./schemas.js";

// Mounted inside groupsRouter, which supplies requireAuth.
export const teamBuilderRouter = Router();

teamBuilderRouter.get(
  "/:id/team-candidates",
  validateParams(groupIdParamsSchema),
  asyncHandler(teamBuilderController.candidates),
);
teamBuilderRouter.post(
  "/:id/team-score",
  validateParams(groupIdParamsSchema),
  validateBody(teamScoreSchema),
  asyncHandler(teamBuilderController.score),
);
teamBuilderRouter.get(
  "/:id/team-suggestion",
  validateParams(groupIdParamsSchema),
  asyncHandler(teamBuilderController.suggestion),
);
