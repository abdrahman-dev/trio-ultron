import type { RequestHandler } from "express";
import { env } from "../../config/env.js";
import { ForbiddenError, UnsupportedMediaTypeError } from "../errors/index.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CSRF_BLOCKED_MESSAGE = "Request blocked. Reload the page and try again.";

function isAllowedReferer(referer: string): boolean {
  try {
    return new URL(referer).origin === env.FRONTEND_ORIGIN;
  } catch {
    return false;
  }
}

export const csrfProtection: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  if (req.get("X-Requested-With") !== "XMLHttpRequest") {
    next(new ForbiddenError(CSRF_BLOCKED_MESSAGE));
    return;
  }

  const origin = req.get("Origin");
  if (origin !== undefined) {
    if (origin !== env.FRONTEND_ORIGIN) {
      next(new ForbiddenError(CSRF_BLOCKED_MESSAGE));
      return;
    }
  } else {
    const referer = req.get("Referer");
    if (referer !== undefined && !isAllowedReferer(referer)) {
      next(new ForbiddenError(CSRF_BLOCKED_MESSAGE));
      return;
    }
  }

  // Check the declared header, not req.is(): req.is() returns null for
  // body-less mutations such as DELETE, which still must declare JSON.
  const contentType = req.get("Content-Type") ?? "";
  if (!/^application\/json\s*(;|$)/i.test(contentType)) {
    next(new UnsupportedMediaTypeError("Content-Type must be application/json"));
    return;
  }

  next();
};
