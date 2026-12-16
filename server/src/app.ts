import express, { type NextFunction, type Request, type Response, Router } from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { AppError, NotFoundError, ValidationError } from "./common/errors/index.js";
import { sendData } from "./common/utils/response.js";

interface BodyParserError {
  status?: number;
  type?: string;
}

function isBodyParserError(error: unknown): error is BodyParserError {
  return typeof error === "object" && error !== null && "type" in error && "status" in error;
}

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY_HOPS);

  app.use(helmet());
  app.use(express.json({ limit: "16kb" }));

  const apiRouter = Router();

  apiRouter.get("/health", (_req, res) => {
    sendData(res, { status: "ok" });
  });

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
      res.status(error.statusCode).json({ error: { code: error.code, message: error.message } });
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
