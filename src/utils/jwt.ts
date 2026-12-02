import jwt from "jsonwebtoken";
import env from "../config/env";
import type { AuthUser, Role } from "../types/express";

export const signToken = (payload: AuthUser): string =>
  jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });

/** Returns the decoded payload, or null if the token is invalid/expired. */
export const verifyToken = (token: string): AuthUser | null => {
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    if (typeof decoded === "string") return null;
    const { id, role } = decoded as { id?: unknown; role?: unknown };
    if (typeof id !== "number" || (role !== "attendee" && role !== "organizer")) {
      return null;
    }
    return { id, role: role as Role };
  } catch {
    return null;
  }
};
