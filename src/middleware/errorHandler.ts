import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

function clientErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;

  const candidate = error as { status?: unknown; statusCode?: unknown };
  const status =
    typeof candidate.status === "number"
      ? candidate.status
      : typeof candidate.statusCode === "number"
        ? candidate.statusCode
        : undefined;

  return status !== undefined && status >= 400 && status < 500 ? status : undefined;
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Request validation failed.",
      errors: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  // Body parser errors (malformed JSON, payload too large, unsupported encoding, ...).
  const parserStatus = clientErrorStatus(error);
  if (parserStatus !== undefined) {
    const message =
      parserStatus === 413
        ? "Request body is too large."
        : parserStatus === 400
          ? "Malformed request body. Please send valid JSON."
          : "The request could not be processed.";
    res.status(parserStatus).json({ success: false, message });
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
    return;
  }

  console.error("Unhandled API error:", error);
  const message =
    process.env.NODE_ENV === "production"
      ? "An unexpected server error occurred."
      : error instanceof Error
        ? error.message
        : "An unexpected server error occurred.";

  res.status(500).json({ success: false, message });
};
