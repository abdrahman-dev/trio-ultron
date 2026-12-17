import { Router } from "express";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { requireAuth } from "../../common/middleware/authenticate.js";
import { validateBody, validateParams } from "../../common/middleware/validate.js";
import { teamBuilderRouter } from "../teamBuilder/routes.js";
import * as coachingController from "./controller.js";
import {
  addMemberSchema,
  assignTasksSchema,
  createGroupSchema,
  createPlanSchema,
  groupIdParamsSchema,
  groupMemberParamsSchema,
  planIdParamsSchema,
} from "./schemas.js";

export const groupsRouter = Router();

groupsRouter.use(requireAuth);

groupsRouter.post("/", validateBody(createGroupSchema), asyncHandler(coachingController.create));
groupsRouter.get("/", asyncHandler(coachingController.list));
groupsRouter.get(
  "/:id",
  validateParams(groupIdParamsSchema),
  asyncHandler(coachingController.details),
);
groupsRouter.post(
  "/:id/members",
  validateParams(groupIdParamsSchema),
  validateBody(addMemberSchema),
  asyncHandler(coachingController.addMember),
);
groupsRouter.delete(
  "/:id/members/:userId",
  validateParams(groupMemberParamsSchema),
  asyncHandler(coachingController.removeMember),
);
groupsRouter.post(
  "/:id/plans",
  validateParams(groupIdParamsSchema),
  validateBody(createPlanSchema),
  asyncHandler(coachingController.createPlan),
);
groupsRouter.get(
  "/:id/plans",
  validateParams(groupIdParamsSchema),
  asyncHandler(coachingController.listPlans),
);
groupsRouter.use(teamBuilderRouter);

export const plansRouter = Router();

plansRouter.use(requireAuth);

plansRouter.get(
  "/:id",
  validateParams(planIdParamsSchema),
  asyncHandler(coachingController.studentPlan),
);
plansRouter.post(
  "/:id/tasks",
  validateParams(planIdParamsSchema),
  validateBody(assignTasksSchema),
  asyncHandler(coachingController.assignTasks),
);
plansRouter.get(
  "/:id/progress",
  validateParams(planIdParamsSchema),
  asyncHandler(coachingController.progress),
);
