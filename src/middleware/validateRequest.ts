import type { RequestHandler } from "express";
import type { ZodTypeAny } from "zod";
import { ApiError } from "./errorHandler.js";

export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      next(
        new ApiError(
          400,
          result.error.issues
            .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
            .join("; "),
        ),
      );
      return;
    }

    // Keep transformed values (for example, eventDate as a Date) for controllers.
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema: ZodTypeAny): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      next(
        new ApiError(
          400,
          result.error.issues
            .map((issue) => `${issue.path.join(".") || "query"}: ${issue.message}`)
            .join("; "),
        ),
      );
      return;
    }

    res.locals.validatedQuery = result.data;
    next();
  };
}
