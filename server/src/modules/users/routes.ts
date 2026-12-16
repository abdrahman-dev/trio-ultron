import { Router } from "express";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { requireAuth } from "../../common/middleware/authenticate.js";
import { validateBody } from "../../common/middleware/validate.js";
import * as usersController from "./controller.js";
import { challengeSchema } from "./schemas.js";

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.post(
  "/me/codeforces/challenge",
  validateBody(challengeSchema),
  asyncHandler(usersController.challenge),
);
usersRouter.post("/me/codeforces/verify", asyncHandler(usersController.verify));
usersRouter.post("/me/sync", asyncHandler(usersController.syncStart));
usersRouter.get("/me/sync/status", asyncHandler(usersController.syncStatus));
