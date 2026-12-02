import type { NextFunction, Request, Response } from "express";
import type { ZodError, ZodTypeAny } from "zod";
import { AppError, type FieldError } from "../utils/AppError";

type Source = "body" | "query" | "params";

const toFieldErrors = (error: ZodError): FieldError[] =>
  error.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  }));

export const validate = (schema: ZodTypeAny, source: Source = "body") => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const input = source === "body" ? (req.body ?? {}) : req[source];
    const result = schema.safeParse(input);
    if (!result.success) {
      throw new AppError(400, "Validation Error", toFieldErrors(result.error));
    }
    // Express 5 makes req.query / req.params read-only getters, so only the
    // body is replaced with the parsed value; controllers re-read the rest.
    if (source === "body") req.body = result.data;
    next();
  };
};
