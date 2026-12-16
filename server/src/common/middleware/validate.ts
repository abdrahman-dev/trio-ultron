import type { RequestHandler } from "express";
import { z } from "zod";
import { ValidationError } from "../errors/index.js";

export function validateParams(schema: z.ZodType<Record<string, string>>): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.params);

    if (!result.success) {
      const details = result.error.issues
        .map((issue) => `${issue.path.join(".") || "params"}: ${issue.message}`)
        .join("; ");
      next(new ValidationError(`Invalid route parameters: ${details}`));
      return;
    }

    next();
  };
}

export function validateQuery<T>(schema: z.ZodType<T>): RequestHandler {
  return (req, res, next) => {
    const strictSchema = schema instanceof z.ZodObject ? schema.strict() : schema;
    const result = strictSchema.safeParse(req.query);

    if (!result.success) {
      const details = result.error.issues
        .map((issue) => `${issue.path.join(".") || "query"}: ${issue.message}`)
        .join("; ");
      next(new ValidationError(`Invalid query parameters: ${details}`));
      return;
    }

    res.locals.query = result.data;
    next();
  };
}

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
