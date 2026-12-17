import { Router } from "express";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { requireAuth } from "../../common/middleware/authenticate.js";
import { validateBody } from "../../common/middleware/validate.js";
import * as usersController from "./controller.js";
import {
  createUserRateLimiters,
  type UserRateLimitOptions,
} from "./rateLimit.js";
import { challengeSchema, updateTeamPreferenceSchema } from "./schemas.js";

export function createUsersRouter(options: UserRateLimitOptions = {}) {
  const usersRouter = Router();
  const rateLimits = createUserRateLimiters(options);

  usersRouter.use(requireAuth);

  usersRouter.patch(
    "/me",
    validateBody(updateTeamPreferenceSchema),
    asyncHandler(usersController.updateTeamPreference),
  );
  usersRouter.post(
    "/me/codeforces/challenge",
    rateLimits.challenge.ip,
    rateLimits.challenge.user,
    validateBody(challengeSchema),
    asyncHandler(usersController.challenge),
  );
  usersRouter.post(
    "/me/codeforces/verify",
    rateLimits.verify.ip,
    rateLimits.verify.user,
    asyncHandler(usersController.verify),
  );
  usersRouter.post("/me/sync", asyncHandler(usersController.syncStart));
  usersRouter.get("/me/sync/status", asyncHandler(usersController.syncStatus));

  return usersRouter;
}
