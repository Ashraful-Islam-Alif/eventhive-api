import type { Request, Response } from "express";
import sendResponse from "../../utils/sendResponse";
import * as authService from "./auth.service";

export const signup = async (req: Request, res: Response) => {
  const user = await authService.signup(req.body);
  sendResponse(res, 201, "User registered successfully", user);
};

export const login = async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const data = await authService.login(email, password);
  sendResponse(res, 200, "Login successful", data);
};
