import type { RequestHandler } from "express";
import { z } from "zod";
import { ValidationError } from "../errors/index.js";

export function validateBody<T>(schema: z.ZodType<T>): RequestHandler {
  return (req, _res, next) => {
    const strictSchema = schema instanceof z.ZodObject ? schema.strict() : schema;
    const result = strictSchema.safeParse(req.body);

    if (!result.success) {
      const details = result.error.issues
        .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
        .join("; ");
      next(new ValidationError(`Invalid request body: ${details}`));
      return;
    }

    req.body = result.data;
    next();
  };
}
