import type { Request, RequestHandler } from "express";
import { asyncHandler } from "./asyncHandler.js";
import { UnauthorizedError } from "../errors/index.js";
import { clearSessionCookie, readSessionToken } from "../utils/sessionCookie.js";
import {
  authenticateSession,
  type AuthenticatedSession,
} from "../../modules/auth/service.js";

type RequestWithAuth = Request & { auth?: AuthenticatedSession };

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
