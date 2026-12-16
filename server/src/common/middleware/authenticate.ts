import type { Request, RequestHandler } from "express";
import { asyncHandler } from "./asyncHandler.js";
import { AppError, UnauthorizedError } from "../errors/index.js";
import { clearSessionCookie, readSessionToken } from "../utils/sessionCookie.js";
import {
  authenticateSession,
  type AuthenticatedSession,
} from "../../modules/auth/service.js";

type RequestWithAuth = Request & { auth?: AuthenticatedSession };

// SEC-2.11: a temporary credential only unlocks the forced password change.
const PASSWORD_LOCK_ALLOWED_PATHS = new Set([
  "/api/v1/auth/me",
  "/api/v1/auth/logout",
  "/api/v1/auth/change-password",
]);

function isAllowedWhilePasswordLocked(req: Request): boolean {
  const path = (req.originalUrl.split("?")[0] ?? "").replace(/\/+$/, "");
  return PASSWORD_LOCK_ALLOWED_PATHS.has(path);
}

export const requireAuth: RequestHandler = asyncHandler(async (req, res, next) => {
  const token = readSessionToken(req);

  if (!token) {
    throw new UnauthorizedError();
  }

  let auth: AuthenticatedSession;

  try {
    auth = await authenticateSession(token);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      clearSessionCookie(res);
    }
    throw error;
  }

  if (auth.user.mustChangePassword && !isAllowedWhilePasswordLocked(req)) {
    throw new AppError(
      403,
      "PASSWORD_CHANGE_REQUIRED",
      "Change your password before continuing.",
    );
  }

  (req as RequestWithAuth).auth = auth;
  res.set("Cache-Control", "no-store");
  next();
});

export function getAuth(req: Request): AuthenticatedSession {
  const auth = (req as RequestWithAuth).auth;

  if (!auth) {
    throw new UnauthorizedError();
  }

  return auth;
}
