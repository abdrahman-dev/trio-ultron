import express, { type NextFunction, type Request, type Response, Router } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { AppError, NotFoundError, TooManyRequestsError, ValidationError } from "./common/errors/index.js";
import { csrfProtection } from "./common/middleware/csrf.js";
import { sendData } from "./common/utils/response.js";
import { createAuthRouter } from "./modules/auth/routes.js";
import type { AuthRateLimitOptions } from "./modules/auth/rateLimit.js";
import { analyticsRouter } from "./modules/analytics/routes.js";
import { groupsRouter, plansRouter } from "./modules/coaching/routes.js";
import { problemsRouter } from "./modules/problems/routes.js";
import { createUsersRouter } from "./modules/users/routes.js";
import type { UserRateLimitOptions } from "./modules/users/rateLimit.js";

interface BodyParserError {
  status?: number;
  type?: string;
}

function isBodyParserError(error: unknown): error is BodyParserError {
  return typeof error === "object" && error !== null && "type" in error && "status" in error;
}

export interface AppOptions {
  authRateLimits?: AuthRateLimitOptions;
  userRateLimits?: UserRateLimitOptions;
}

export function createApp(options: AppOptions = {}) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY_HOPS);

  app.use(helmet());
  app.use((_req, res, next) => {
    res.vary("Origin");
    next();
  });
  app.use(
    cors({
      origin: (origin, callback) => {
        callback(null, origin === env.FRONTEND_ORIGIN ? env.FRONTEND_ORIGIN : false);
      },
      credentials: true,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "X-Requested-With"],
    }),
  );
  app.use(cookieParser());
  app.use("/api/v1", csrfProtection);
  app.use(express.json({ limit: "16kb" }));

  const apiRouter = Router();

  apiRouter.get("/health", (_req, res) => {
    sendData(res, { status: "ok" });
  });

  apiRouter.use("/auth", createAuthRouter(options.authRateLimits));
  apiRouter.use("/users", createUsersRouter(options.userRateLimits));
  apiRouter.use("/analytics", analyticsRouter);
  apiRouter.use("/problems", problemsRouter);
  apiRouter.use("/groups", groupsRouter);
  apiRouter.use("/plans", plansRouter);

  app.use("/api/v1", apiRouter);

  app.use((_req, _res, next) => {
    next(new NotFoundError("Route not found"));
  });

  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }

    if (error instanceof AppError) {
      const retryAfterSeconds =
        error instanceof TooManyRequestsError ? error.retryAfterSeconds : undefined;

      if (retryAfterSeconds !== undefined) {
        res.set("Retry-After", String(retryAfterSeconds));
      }

      res.status(error.statusCode).json({
        error: { code: error.code, message: error.message },
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      });
      return;
    }

    if (isBodyParserError(error)) {
      if (error.type === "entity.too.large") {
        res.status(413).json({
          error: { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large" },
        });
        return;
      }

      if (error.type === "entity.parse.failed") {
        const validationError = new ValidationError("Invalid JSON body");
        res.status(validationError.statusCode).json({
          error: { code: validationError.code, message: validationError.message },
        });
        return;
      }
    }

    console.error("Unhandled application error:", error);
    res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "Internal server error" },
    });
  });

  return app;
}
