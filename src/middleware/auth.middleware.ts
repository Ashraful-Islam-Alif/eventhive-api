import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";
import { verifyToken } from "../utils/jwt";
import type { Role } from "../types/express";

/** Accepts both `Authorization: Bearer <token>` and `Authorization: <token>`. */
const extractToken = (header: string | undefined): string | null => {
  if (!header) return null;
  const value = header.trim();
  if (!value) return null;
  const match = /^Bearer\s+(.+)$/i.exec(value);
  const token = (match ? match[1] : value)?.trim();
  return token ? token : null;
};

/** Authenticates the request; if roles are given, also enforces RBAC (403). */
export const auth = (...roles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const token = extractToken(req.headers.authorization);
    if (!token) throw new AppError(401, "Unauthorized: token is missing");

    const user = verifyToken(token);
    if (!user) throw new AppError(401, "Unauthorized: invalid or expired token");

    if (roles.length > 0 && !roles.includes(user.role)) {
      throw new AppError(403, "Forbidden: you do not have permission");
    }

    req.user = user;
    next();
  };
};
