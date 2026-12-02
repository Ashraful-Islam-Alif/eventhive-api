import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// Centralized 4-argument error handler (sync errors and rejected promises
// from async handlers both end up here in Express 5).
export const errorHandler = (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  const e = err as { type?: string; code?: string };

  if (e?.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Validation Error",
      errors: [{ field: "body", message: "Malformed JSON in request body" }],
    });
  }
  if (e?.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Payload too large" });
  }

  // Postgres: unique / check / FK violations, invalid text representation
  if (e?.code === "23505") {
    return res.status(409).json({ success: false, message: "Resource already exists" });
  }
  if (e?.code === "23514" || e?.code === "23503" || e?.code === "22P02") {
    return res.status(400).json({ success: false, message: "Invalid data provided" });
  }

  console.error(err);
  return res.status(500).json({ success: false, message: "Internal Server Error" });
};
