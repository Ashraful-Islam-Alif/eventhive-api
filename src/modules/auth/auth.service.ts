import bcrypt from "bcryptjs";
import { AppError } from "../../utils/AppError";
import { signToken } from "../../utils/jwt";
import type { Role } from "../../types/express";
import * as authRepository from "./auth.repository";

const SALT_ROUNDS = 10;

interface SignupInput {
  name: string;
  email: string;
  password: string;
  role?: Role | undefined;
}

export const signup = async (input: SignupInput) => {
  const existing = await authRepository.findByEmail(input.email);
  if (existing) throw new AppError(409, "Email is already registered");

  const hashed = await bcrypt.hash(input.password, SALT_ROUNDS);
  try {
    return await authRepository.createUser(input.name, input.email, hashed, input.role ?? "attendee");
  } catch (error) {
    // Race condition on the UNIQUE(email) constraint
    if ((error as { code?: string }).code === "23505") {
      throw new AppError(409, "Email is already registered");
    }
    throw error;
  }
};

export const login = async (email: string, password: string) => {
  const user = await authRepository.findByEmail(email);
  const valid = user ? await bcrypt.compare(password, user.password) : false;
  if (!user || !valid) throw new AppError(401, "Invalid email or password");

  const token = signToken({ id: user.id, role: user.role });
  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
};
